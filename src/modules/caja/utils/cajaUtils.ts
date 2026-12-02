import dayjs from "dayjs";
import { COP_FALLBACK, VES_FALLBACK } from "../../donations/constants/rates";
import {
  type MonedaCaja,
  type PuntoConsolidado,
  type PuntoTasaUsd,
  type RangoFechaCaja,
  type SaldoCaja,
  type TasaHistorica,
} from "../types";

export const MONEDAS_CAJA: MonedaCaja[] = ["USD", "VES", "COP"];

export interface MovimientoCaja {
  fecha: string;
  moneda: MonedaCaja;
  delta: number;
}

export function getCutoffDateStr(
  range: RangoFechaCaja,
  referenceDate: Date = new Date(),
): string {
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  return dayjs(referenceDate).subtract(days, "day").format("YYYY-MM-DD");
}

export function normalizeCurrency(raw: unknown): MonedaCaja | null {
  const code = String(raw ?? "USD")
    .trim()
    .toUpperCase();
  if (code === "USD" || code === "VES" || code === "COP") {
    return code;
  }
  return null;
}

export function formatCajaFechaLabel(
  fecha: string,
  range: RangoFechaCaja,
): string {
  return range === "90d"
    ? dayjs(fecha).format("DD/MM/YY")
    : dayjs(fecha).format("DD MMM");
}

export function calculateSaldosEquivalentesUsd(
  saldos: SaldoCaja[],
  activeRates: { tasa_ves: number; tasa_cop: number },
): Record<MonedaCaja, number> {
  const usd = saldos.find((s) => s.moneda === "USD")?.saldo_actual ?? 0;
  const ves = saldos.find((s) => s.moneda === "VES")?.saldo_actual ?? 0;
  const cop = saldos.find((s) => s.moneda === "COP")?.saldo_actual ?? 0;

  return {
    USD: usd,
    VES: ves / activeRates.tasa_ves,
    COP: cop / activeRates.tasa_cop,
  };
}

export function buildUsdRatesSeries(
  tasasHistoricas: TasaHistorica[],
  range: RangoFechaCaja,
  referenceDate: Date = new Date(),
): PuntoTasaUsd[] {
  const cutoff = getCutoffDateStr(range, referenceDate);
  return tasasHistoricas
    .filter((t) => t.fecha >= cutoff)
    .map((rate) => ({
      fecha: rate.fecha,
      fechaLabel: formatCajaFechaLabel(rate.fecha, range),
      VES: rate.tasa_ves > 0 ? rate.tasa_ves : VES_FALLBACK,
      COP: rate.tasa_cop > 0 ? rate.tasa_cop : COP_FALLBACK,
    }));
}

export function buildConsolidadoSeries(
  tasasHistoricas: TasaHistorica[],
  movimientos: MovimientoCaja[],
  range: RangoFechaCaja,
  referenceDate: Date = new Date(),
): PuntoConsolidado[] {
  if (tasasHistoricas.length === 0 && movimientos.length === 0) {
    return [];
  }

  const ratesByDate = new Map<string, TasaHistorica>();
  tasasHistoricas.forEach((r) => ratesByDate.set(r.fecha, r));

  const deltasByDate = new Map<string, Record<MonedaCaja, number>>();
  movimientos.forEach((m) => {
    const current = deltasByDate.get(m.fecha) ?? {
      USD: 0,
      VES: 0,
      COP: 0,
    };
    current[m.moneda] += m.delta;
    deltasByDate.set(m.fecha, current);
  });

  const allDates = Array.from(
    new Set([...ratesByDate.keys(), ...deltasByDate.keys()]),
  ).sort();

  const runningBalances: Record<MonedaCaja, number> = {
    USD: 0,
    VES: 0,
    COP: 0,
  };

  const firstRate = tasasHistoricas[0];
  let currentVes =
    firstRate && firstRate.tasa_ves > 0 ? firstRate.tasa_ves : VES_FALLBACK;
  let currentCop =
    firstRate && firstRate.tasa_cop > 0 ? firstRate.tasa_cop : COP_FALLBACK;

  const cutoff = getCutoffDateStr(range, referenceDate);
  const series: PuntoConsolidado[] = [];

  allDates.forEach((fecha) => {
    const dayDeltas = deltasByDate.get(fecha);
    if (dayDeltas) {
      runningBalances.USD += dayDeltas.USD;
      runningBalances.VES += dayDeltas.VES;
      runningBalances.COP += dayDeltas.COP;
    }

    const dayRate = ratesByDate.get(fecha);
    if (dayRate) {
      if (dayRate.tasa_ves > 0) currentVes = dayRate.tasa_ves;
      if (dayRate.tasa_cop > 0) currentCop = dayRate.tasa_cop;
    }

    if (fecha >= cutoff) {
      const consolidadoUsd =
        runningBalances.USD +
        runningBalances.VES / currentVes +
        runningBalances.COP / currentCop;

      series.push({
        fecha,
        fechaLabel: formatCajaFechaLabel(fecha, range),
        consolidadoUsd: Number(consolidadoUsd.toFixed(2)),
      });
    }
  });

  return series;
}
