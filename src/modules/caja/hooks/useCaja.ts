import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../config/supabase";
import { getErrorMessage } from "../../../utils/error";
import { COP_FALLBACK, VES_FALLBACK } from "../../donations/hooks/useRates";
import {
  type MonedaCaja,
  type PuntoConsolidado,
  type PuntoTasaUsd,
  type RangoFechaCaja,
  type SaldoCaja,
  type TasaHistorica,
} from "../types";
import {
  buildConsolidadoSeries,
  buildUsdRatesSeries,
  calculateSaldosEquivalentesUsd,
  MONEDAS_CAJA,
  type MovimientoCaja,
  normalizeCurrency,
} from "../utils/cajaUtils";

export { MONEDAS_CAJA };

const DEFAULT_SALDOS: SaldoCaja[] = MONEDAS_CAJA.map((moneda) => ({
  moneda,
  saldo_actual: 0,
  updated_at: null,
}));

async function loadSnapshot() {
  const [saldosRes, tasasRes, recibidasRes, entregadasRes] = await Promise.all([
    supabase.from("caja_monedas").select("moneda, saldo_actual, updated_at"),
    supabase
      .from("tasas_cambio")
      .select("id, fecha, tasa_ves, tasa_cop, updated_at")
      .order("fecha", { ascending: true }),
    supabase
      .from("donaciones_recibidas")
      .select("fecha, moneda, monto_original")
      .not("monto_original", "is", null),
    supabase
      .from("donaciones_entregadas")
      .select("fecha, moneda, monto_original")
      .not("monto_original", "is", null),
  ]);

  if (saldosRes.error) throw saldosRes.error;
  if (tasasRes.error) throw tasasRes.error;
  if (recibidasRes.error) throw recibidasRes.error;
  if (entregadasRes.error) throw entregadasRes.error;

  const saldosMap = new Map<
    MonedaCaja,
    { saldo_actual: number; updated_at: string | null }
  >();

  (saldosRes.data ?? []).forEach((row) => {
    const code = normalizeCurrency(row.moneda);
    if (code) {
      saldosMap.set(code, {
        saldo_actual: Number(row.saldo_actual) || 0,
        updated_at: row.updated_at ?? null,
      });
    }
  });

  const mappedSaldos = MONEDAS_CAJA.map((moneda) => {
    const entry = saldosMap.get(moneda);
    return {
      moneda,
      saldo_actual: entry?.saldo_actual ?? 0,
      updated_at: entry?.updated_at ?? null,
    };
  });

  const mappedRates: TasaHistorica[] = (tasasRes.data ?? []).map((row) => ({
    id: row.id,
    fecha: row.fecha,
    tasa_ves: Number(row.tasa_ves) || 0,
    tasa_cop: Number(row.tasa_cop) || 0,
    updated_at: row.updated_at ?? null,
  }));

  const mappedMovimientos: MovimientoCaja[] = [];

  (recibidasRes.data ?? []).forEach((row) => {
    const moneda = normalizeCurrency(row.moneda);
    const monto = Number(row.monto_original) || 0;
    if (row.fecha && moneda && monto !== 0) {
      mappedMovimientos.push({
        fecha: String(row.fecha).slice(0, 10),
        moneda,
        delta: monto,
      });
    }
  });

  (entregadasRes.data ?? []).forEach((row) => {
    const moneda = normalizeCurrency(row.moneda);
    const monto = Number(row.monto_original) || 0;
    if (row.fecha && moneda && monto !== 0) {
      mappedMovimientos.push({
        fecha: String(row.fecha).slice(0, 10),
        moneda,
        delta: -monto,
      });
    }
  });

  return {
    saldos: mappedSaldos,
    tasasHistoricas: mappedRates,
    movimientos: mappedMovimientos,
  };
}

export function useCaja() {
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["caja_snapshot"],
    queryFn: loadSnapshot,
  });

  const saldos = data?.saldos ?? DEFAULT_SALDOS;
  const tasasHistoricas = useMemo(
    () => data?.tasasHistoricas ?? [],
    [data?.tasasHistoricas],
  );
  const movimientos = useMemo(
    () => data?.movimientos ?? [],
    [data?.movimientos],
  );

  const latestRate = useMemo<TasaHistorica | null>(() => {
    if (tasasHistoricas.length === 0) return null;
    return tasasHistoricas[tasasHistoricas.length - 1];
  }, [tasasHistoricas]);

  const activeRates = useMemo(
    () => ({
      tasa_ves:
        latestRate && latestRate.tasa_ves > 0
          ? latestRate.tasa_ves
          : VES_FALLBACK,
      tasa_cop:
        latestRate && latestRate.tasa_cop > 0
          ? latestRate.tasa_cop
          : COP_FALLBACK,
      isFallback: !latestRate,
    }),
    [latestRate],
  );

  const saldosEquivalentesUsd = useMemo(
    () => calculateSaldosEquivalentesUsd(saldos, activeRates),
    [saldos, activeRates],
  );

  const totalConsolidadoUsd = useMemo(
    () =>
      saldosEquivalentesUsd.USD +
      saldosEquivalentesUsd.VES +
      saldosEquivalentesUsd.COP,
    [saldosEquivalentesUsd],
  );

  const getUsdRatesSeries = useCallback(
    (range: RangoFechaCaja): PuntoTasaUsd[] =>
      buildUsdRatesSeries(tasasHistoricas, range),
    [tasasHistoricas],
  );

  const getConsolidadoSeries = useCallback(
    (range: RangoFechaCaja): PuntoConsolidado[] =>
      buildConsolidadoSeries(tasasHistoricas, movimientos, range),
    [tasasHistoricas, movimientos],
  );

  return {
    saldos,
    tasasHistoricas,
    latestRate,
    activeRates,
    totalConsolidadoUsd,
    loading: isLoading || isFetching,
    error: error
      ? getErrorMessage(
          error,
          "No se pudo cargar la información de caja y tasas.",
        )
      : null,
    refetch,
    getUsdRatesSeries,
    getConsolidadoSeries,
  };
}
