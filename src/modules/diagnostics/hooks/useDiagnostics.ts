import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../config/supabase";
import { type Diagnostico } from "../../patients/types";

export function useDiagnostics() {
  const queryClient = useQueryClient();

  const {
    data: diagnosticos = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["diagnosticos", "list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("diagnosticos")
        .select("*")
        .order("nombre", { ascending: true });

      if (error) throw error;
      return (data || []) as Diagnostico[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async ({
      id,
      nombre,
      descripcion,
    }: {
      id: string | null;
      nombre: string;
      descripcion: string;
    }) => {
      if (id) {
        const { error } = await supabase
          .from("diagnosticos")
          .update({
            nombre: nombre.trim(),
            descripcion: descripcion.trim() || null,
          })
          .eq("id", id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("diagnosticos")
          .insert([
            {
              nombre: nombre.trim(),
              descripcion: descripcion.trim() || null,
            },
          ]);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["diagnosticos"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from("diagnosticos")
        .delete()
        .eq("id", id)
        .select("id");

      if (error) throw error;
      if (!data || data.length === 0) {
        throw Object.assign(
          new Error("No tienes permisos para eliminar diagnósticos."),
          { code: "42501" }
        );
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["diagnosticos"] });
    },
  });

  const handleSaveDiagnostico = async (
    id: string | null,
    nombre: string,
    descripcion: string
  ) => {
    try {
      await saveMutation.mutateAsync({ id, nombre, descripcion });
    } catch (err) {
      console.error("Error al guardar diagnóstico:", err);
      throw err;
    }
  };

  const handleDeleteDiagnostico = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
    } catch (err) {
      console.error("Error al eliminar diagnóstico:", err);
      throw err;
    }
  };

  return {
    diagnosticos,
    loading: isLoading || saveMutation.isPending || deleteMutation.isPending,
    fetchDiagnostics: refetch,
    handleSaveDiagnostico,
    handleDeleteDiagnostico,
  };
}
