import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../config/supabase";
import { type Ayuda } from "../types";

export function useAyudas() {
  const queryClient = useQueryClient();

  const {
    data: ayudas = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["catalogo_ayudas", "list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("catalogo_ayudas")
        .select("*")
        .order("nombre_articulo", { ascending: true });

      if (error) throw error;
      return (data || []) as Ayuda[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async ({
      id,
      nombreArticulo,
      categoria,
    }: {
      id: string | null;
      nombreArticulo: string;
      categoria: string;
    }) => {
      if (id) {
        const { error } = await supabase
          .from("catalogo_ayudas")
          .update({
            nombre_articulo: nombreArticulo.trim(),
            categoria,
          })
          .eq("id", id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("catalogo_ayudas")
          .insert([
            {
              nombre_articulo: nombreArticulo.trim(),
              categoria,
            },
          ]);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["catalogo_ayudas"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from("catalogo_ayudas")
        .delete()
        .eq("id", id)
        .select("id");

      if (error) throw error;
      if (!data || data.length === 0) {
        throw Object.assign(
          new Error("No tienes permisos para eliminar artículos del catálogo."),
          { code: "42501" }
        );
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["catalogo_ayudas"] });
    },
  });

  const handleSaveAyuda = async (
    id: string | null,
    nombreArticulo: string,
    categoria: string
  ) => {
    try {
      await saveMutation.mutateAsync({ id, nombreArticulo, categoria });
    } catch (err) {
      console.error("Error al guardar el artículo de ayuda:", err);
      throw err;
    }
  };

  const handleDeleteAyuda = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
    } catch (err) {
      console.error("Error al eliminar el artículo de ayuda:", err);
      throw err;
    }
  };

  return {
    ayudas,
    loading: isLoading || saveMutation.isPending || deleteMutation.isPending,
    fetchAyudas: refetch,
    handleSaveAyuda,
    handleDeleteAyuda,
  };
}
