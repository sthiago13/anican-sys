import { describe, expect, it } from "vitest";
import {
  buildConsolidadoSeries,
  buildUsdRatesSeries,
  calculateSaldosEquivalentesUsd,
  normalizeCurrency,
} from "../cajaUtils";
import { COP_FALLBACK, VES_FALLBACK } from "../../../donations/constants/rates";
import { type TasaHistorica } from "../../types";

describe("caja/cajaUtils", () => {
  describe("normalizeCurrency", () => {
    it("normalizes valid currency codes regardless of casing and whitespace", () => {
      expect(normalizeCurrency("usd")).toBe("USD");
      expect(normalizeCurrency(" ves ")).toBe("VES");
      expect(normalizeCurrency("Cop")).toBe("COP");
    });

    it("defaults null/undefined to USD and rejects unsupported currencies", () => {
      expect(normalizeCurrency(null)).toBe("USD");
      expect(normalizeCurrency(undefined)).toBe("USD");
      expect(normalizeCurrency("EUR")).toBeNull();
    });
  });

  describe("calculateSaldosEquivalentesUsd", () => {
    it("converts USD, VES, and COP balances into USD equivalents", () => {
      const result = calculateSaldosEquivalentesUsd(
        [
          { moneda: "USD", saldo_actual: 200, updated_at: null },
          { moneda: "VES", saldo_actual: 1400, updated_at: null },
          { moneda: "COP", saldo_actual: 8000, updated_at: null },
        ],
        { tasa_ves: 700, tasa_cop: 4000 },
      );

      expect(result.USD).toBe(200);
      expect(result.VES).toBeCloseTo(2, 4);
      expect(result.COP).toBeCloseTo(2, 4);
    });
  });

  describe("buildUsdRatesSeries", () => {
    const refDate = new Date("2026-06-15T12:00:00Z");
    const tasas: TasaHistorica[] = [
      { id: "1", fecha: "2026-01-01", tasa_ves: 500, tasa_cop: 3000 },
      { id: "2", fecha: "2026-06-10", tasa_ves: 710, tasa_cop: 0 },
    ];

    it("filters rates within range and applies fallbacks for non-positive values", () => {
      const series = buildUsdRatesSeries(tasas, "30d", refDate);
      expect(series).toHaveLength(1);
      expect(series[0].fecha).toBe("2026-06-10");
      expect(series[0].VES).toBe(710);
      expect(series[0].COP).toBe(COP_FALLBACK);
    });
  });

  describe("buildConsolidadoSeries", () => {
    const refDate = new Date("2026-06-15T12:00:00Z");

    it("returns empty array when there are neither rates nor movements", () => {
      expect(buildConsolidadoSeries([], [], "30d", refDate)).toEqual([]);
    });

    it("accumulates running balances across currencies and applies daily rates", () => {
      const tasas: TasaHistorica[] = [
        { id: "1", fecha: "2026-06-01", tasa_ves: 100, tasa_cop: 4000 },
        { id: "2", fecha: "2026-06-10", tasa_ves: 200, tasa_cop: 4000 },
      ];
      const movimientos = [
        { fecha: "2026-06-01", moneda: "USD" as const, delta: 100 },
        { fecha: "2026-06-01", moneda: "VES" as const, delta: 1000 }, // 10 USD a tasa 100
        { fecha: "2026-06-10", moneda: "COP" as const, delta: 8000 }, // 2 USD a tasa 4000; VES ahora vale 1000/200 = 5 USD
        { fecha: "2026-06-10", moneda: "USD" as const, delta: -20 }, // USD ahora 80
      ];

      const series = buildConsolidadoSeries(tasas, movimientos, "30d", refDate);
      expect(series).toHaveLength(2);
      expect(series[0].consolidadoUsd).toBe(110); // 100 + 1000/100
      expect(series[1].consolidadoUsd).toBe(87); // 80 + 1000/200 + 8000/4000 = 80 + 5 + 2
    });

    it("uses fallback rates if movimientos exist without tasasHistoricas", () => {
      const movimientos = [
        { fecha: "2026-06-14", moneda: "VES" as const, delta: VES_FALLBACK * 2 },
      ];
      const series = buildConsolidadoSeries([], movimientos, "7d", refDate);
      expect(series).toHaveLength(1);
      expect(series[0].consolidadoUsd).toBe(2);
    });
  });
});
