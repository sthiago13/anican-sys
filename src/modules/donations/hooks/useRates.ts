import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../config/supabase";
import { useAuth } from "../../auth/hooks/useAuth";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { formatLocalDate } from "../../../utils/date";
import { COP_FALLBACK, VES_FALLBACK } from "../constants/rates";

export { COP_FALLBACK, VES_FALLBACK };

export interface TasaCambio {
  id: string;
  fecha: string;
  tasa_ves: number;
  tasa_cop: number;
  actualizado_por?: string;
  updated_at?: string;
}

async function readLatestRates(): Promise<TasaCambio> {
  const hoyStr = formatLocalDate(new Date());
  try {
    const { data, error } = await supabase
      .from("tasas_cambio")
      .select("*")
      .lte("fecha", hoyStr)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    if (data) {
      return {
        id: data.id,
        fecha: data.fecha,
        tasa_ves: Number(data.tasa_ves),
        tasa_cop: Number(data.tasa_cop),
        actualizado_por: data.actualizado_por || undefined,
        updated_at: data.updated_at,
      };
    }
  } catch (err) {
    console.error("[useRates] Error al consultar tasas_cambio:", err);
  }

  return {
    id: "",
    fecha: hoyStr,
    tasa_ves: VES_FALLBACK,
    tasa_cop: COP_FALLBACK,
  };
}

export function useRates() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { canManageRates } = usePermissions();
  const queryClient = useQueryClient();

  const {
    data: rates = null,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["tasas_cambio", "latest"],
    queryFn: readLatestRates,
  });

  const fetchTodayRates = useCallback(async (): Promise<TasaCambio> => {
    const result = await refetch();
    return result.data ?? (await readLatestRates());
  }, [refetch]);

  const updateMutation = useMutation({
    mutationFn: async ({
      tasaVes,
      tasaCop,
    }: {
      tasaVes: number;
      tasaCop: number;
    }) => {
      if (!canManageRates) {
        throw new Error(
          "No tienes permisos para actualizar las tasas de cambio.",
        );
      }
      if (tasaVes <= 0 || tasaCop <= 0) {
        throw new Error("Las tasas de cambio deben ser mayores que 0.");
      }

      const hoyStr = formatLocalDate(new Date());
      const updateData = {
        tasa_ves: tasaVes,
        tasa_cop: tasaCop,
        actualizado_por: userId,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase.from("tasas_cambio").upsert(
        {
          fecha: hoyStr,
          ...updateData,
        },
        { onConflict: "fecha" },
      );

      if (error) throw error;

      return { hoyStr, tasaVes, tasaCop };
    },
    onSuccess: ({ hoyStr, tasaVes, tasaCop }) => {
      queryClient.setQueryData<TasaCambio>(["tasas_cambio", "latest"], (prev) =>
        prev
          ? { ...prev, fecha: hoyStr, tasa_ves: tasaVes, tasa_cop: tasaCop }
          : { id: "", fecha: hoyStr, tasa_ves: tasaVes, tasa_cop: tasaCop },
      );
      void queryClient.invalidateQueries({ queryKey: ["tasas_cambio"] });
      void queryClient.invalidateQueries({ queryKey: ["caja_snapshot"] });
    },
  });

  const updateTodayRates = async (tasaVes: number, tasaCop: number) => {
    try {
      await updateMutation.mutateAsync({ tasaVes, tasaCop });
    } catch (err) {
      console.error("Error al actualizar las tasas del día:", err);
      throw err;
    }
  };

  return {
    rates,
    loading: isLoading || updateMutation.isPending,
    fetchTodayRates,
    updateTodayRates,
  };
}
