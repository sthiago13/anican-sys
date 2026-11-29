import { useState, useEffect } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../../../config/supabase";
import { type Perfil } from "../../auth/hooks/useAuth";

interface CrearUsuarioResponse {
  ok?: boolean;
  id?: string;
  error?: string;
}

// Extrae el mensaje que devuelve la Edge Function (cuerpo JSON `{ error }`) para mostrarlo
// en el formulario; ante fallos de red u otros, usa un mensaje genérico.
async function mensajeDeErrorFuncion(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as CrearUsuarioResponse;
      if (body?.error) return body.error;
    } catch {
      // Cuerpo no JSON: se usa el mensaje genérico.
    }
    return "No se pudo crear el usuario. Intenta de nuevo.";
  }
  return "No se pudo contactar el servicio de creación de usuarios. Revisa tu conexión.";
}

export function useUsers() {
  const [usuarios, setUsuarios] = useState<Perfil[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchUsuarios = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("perfiles")
        .select("*")
        .order("nombres", { ascending: true });

      if (error) throw error;
      setUsuarios((data || []) as Perfil[]);
    } catch (err) {
      console.error("Error al cargar usuarios:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchUsuarios();
  }, []);

  const handleUpdateRole = async (userId: string, nuevoRol: string) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from("perfiles")
        .update({ rol: nuevoRol })
        .eq("id", userId);

      if (error) throw error;
      await fetchUsuarios();
    } catch (err) {
      console.error("Error al actualizar rol de usuario:", err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (
    nombres: string,
    email: string,
    password: string,
    rol: "Administrador" | "Voluntario"
  ) => {
    setLoading(true);
    try {
      // La Edge Function verifica que el solicitante sea Administrador y crea la cuenta
      // de Auth y su perfil de forma atómica (el registro público está deshabilitado).
      const { error } = await supabase.functions.invoke<CrearUsuarioResponse>("crear-usuario", {
        body: {
          nombres: nombres.trim(),
          email: email.trim(),
          password,
          rol,
        },
      });

      if (error) throw new Error(await mensajeDeErrorFuncion(error));

      await fetchUsuarios();
    } catch (err) {
      console.error("Error al crear usuario:", err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return {
    usuarios,
    loading,
    fetchUsuarios,
    handleUpdateRole,
    handleCreateUser,
  };
}
