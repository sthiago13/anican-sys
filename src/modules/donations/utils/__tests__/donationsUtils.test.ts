import { describe, expect, it } from "vitest";
import {
  calculateDonationPeriodStats,
  entregadasExportColumns,
  getDonationPeriodDays,
  recibidasExportColumns,
} from "../donationsUtils";
import { type DonacionEntregada, type DonacionRecibida } from "../../types";

describe("donations/donationsUtils", () => {
  describe("getDonationPeriodDays", () => {
    it("maps period identifiers to exact day counts", () => {
      expect(getDonationPeriodDays("dia")).toBe(1);
      expect(getDonationPeriodDays("semana")).toBe(7);
      expect(getDonationPeriodDays("mes")).toBe(30);
      expect(getDonationPeriodDays("ano")).toBe(365);
    });
  });

  describe("calculateDonationPeriodStats", () => {
    const referenceNow = new Date("2026-06-15T12:00:00Z");

    const recibidas = [
      { created_at: "2026-06-15T08:00:00Z", monto_equivalente_usd: 100 },
      { created_at: "2026-06-10T10:00:00Z", monto_equivalente_usd: 250.5 },
      { fecha: "2026-05-01", monto_equivalente_usd: 400 },
      { monto_equivalente_usd: 999 }, // Sin fecha, debe ignorarse en rangos temporales
    ];

    const entregadas = [
      { created_at: "2026-06-14T20:00:00Z", monto_equivalente: 45 },
      { fecha: "2026-05-20", monto_equivalente: 120.25 },
      { created_at: "2025-01-10T00:00:00Z", monto_equivalente: 300 },
    ];

    it("sums all entries in historico mode", () => {
      const result = calculateDonationPeriodStats(
        recibidas,
        entregadas,
        "historico",
        referenceNow,
      );

      expect(result.recibidoMonetario).toBeCloseTo(1749.5, 2);
      expect(result.entregadoMonetario).toBeCloseTo(465.25, 2);
      expect(result.entregadasCount).toBe(3);
    });

    it("filters entries within the last 7 days for semana", () => {
      const result = calculateDonationPeriodStats(
        recibidas,
        entregadas,
        "semana",
        referenceNow,
      );

      expect(result.recibidoMonetario).toBeCloseTo(350.5, 2);
      expect(result.entregadoMonetario).toBeCloseTo(45, 2);
      expect(result.entregadasCount).toBe(1);
    });

    it("filters entries within the last 30 days for mes using fecha fallback", () => {
      const result = calculateDonationPeriodStats(
        recibidas,
        entregadas,
        "mes",
        referenceNow,
      );

      expect(result.recibidoMonetario).toBeCloseTo(350.5, 2);
      expect(result.entregadoMonetario).toBeCloseTo(165.25, 2);
      expect(result.entregadasCount).toBe(2);
    });

    it("handles empty arrays cleanly", () => {
      const result = calculateDonationPeriodStats([], [], "mes", referenceNow);
      expect(result).toEqual({
        recibidoMonetario: 0,
        entregadoMonetario: 0,
        entregadasCount: 0,
      });
    });
  });

  describe("export column definitions", () => {
    it("formats recibidas export columns with fallbacks", () => {
      const item: DonacionRecibida = {
        id: "r1",
        fecha: "2026-06-10",
        entidad_donante: "Fundación Aliada",
        monto_o_cantidad: "Aporte económico",
        moneda: "VES",
        monto_original: 7000,
        monto_equivalente_usd: 10,
        id_ayuda: "a1",
      };

      const mapped = recibidasExportColumns.map((c) => c.accessor(item));
      expect(mapped[0]).toBe("Fundación Aliada");
      expect(mapped[2]).toBe("Donación General");
      expect(mapped[4]).toBe("7000 VES");
      expect(mapped[5]).toBe("$ 10.00");
      expect(mapped[6]).toBe("—");
    });

    it("formats entregadas export columns for pacientes and externos", () => {
      const item: DonacionEntregada = {
        id: "e1",
        fecha: "2026-06-12",
        id_paciente: undefined,
        beneficiario_externo: "Hospital Central",
        id_ayuda: "a1",
        cantidad: 3,
        monto_equivalente: 75.5,
        con_soporte: true,
        moneda: "USD",
        monto_original: 75.5,
        tasa_cambio: 1,
        catalogo_ayudas: {
          nombre_articulo: "Jeringas 5ml",
          categoria: "Insumo",
        },
      };

      const mapped = entregadasExportColumns.map((c) => c.accessor(item));
      expect(mapped[0]).toBe("Hospital Central");
      expect(mapped[2]).toBe("Jeringas 5ml");
      expect(mapped[3]).toBe(3);
      expect(mapped[4]).toBe("75.5 USD");
      expect(mapped[5]).toBe("$ 75.50");
      expect(mapped[6]).toBe("Sí");
      expect(mapped[7]).toBe("—");
    });
  });
});
