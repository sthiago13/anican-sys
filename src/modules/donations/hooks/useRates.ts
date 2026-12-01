import { useState, useEffect, useCallback } from "react";
import { supabase } from "../../../config/supabase";
import { useAuth } from "../../auth/hooks/useAuth";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { formatLocalDate } from "../../../utils/date";

export interface TasaCambio {
  id: string;
  fecha: string;
  tasa_ves: number;
  tasa_cop: number;
  actualizado_por?: string;
  updated_at?: string;
}

export const VES_FALLBACK = 700;
export const COP_FALLBACK = 3336.5;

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
  const [rates, setRates] = useState<TasaCambio | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchTodayRates = useCallback(async (): Promise<TasaCambio> => {
    setLoading(true);
    try {
      const latestRates = await readLatestRates();
      setRates(latestRates);
      return latestRates;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateTodayRates = async (tasaVes: number, tasaCop: number) => {
    if (!canManageRates) {
      throw new Error("No tienes permisos para actualizar las tasas de cambio.");
    }
    setLoading(true);
    const hoyStr = formatLocalDate(new Date());
    try {
      if (tasaVes <= 0 || tasaCop <= 0) {
        throw new Error("Las tasas de cambio deben ser mayores que 0.");
      }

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

      setRates((prev) =>
        prev
          ? { ...prev, fecha: hoyStr, tasa_ves: tasaVes, tasa_cop: tasaCop }
          : { id: "", fecha: hoyStr, tasa_ves: tasaVes, tasa_cop: tasaCop },
      );
    } catch (err) {
      console.error("Error al actualizar las tasas del día:", err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadInitialRates = async () => {
      const latestRates = await readLatestRates();
      if (!cancelled) {
        setRates(latestRates);
        setLoading(false);
      }
    };

    void loadInitialRates();

    return () => {
      cancelled = true;
    };
  }, []);

  return {
    rates,
    loading,
    fetchTodayRates,
    updateTodayRates,
  };
}
