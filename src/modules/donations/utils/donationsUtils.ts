import { formatDate } from "../../../utils/date";
import { type ColumnDefinition } from "../../../utils/exportUtils";
import { type DonacionEntregada, type DonacionRecibida } from "../types";

export type PeriodoDonationStats =
  | "dia"
  | "semana"
  | "mes"
  | "ano"
  | "historico";

export interface DonationStatEntry {
  fecha?: string;
  created_at?: string;
  monto_equivalente_usd?: number;
}

export interface DeliveredStatEntry {
  fecha?: string;
  created_at?: string;
  monto_equivalente?: number;
}

export interface DonationPeriodSummary {
  recibidoMonetario: number;
  entregadoMonetario: number;
  entregadasCount: number;
}

export function getDonationPeriodDays(
  periodo: Exclude<PeriodoDonationStats, "historico">,
): number {
  switch (periodo) {
    case "dia":
      return 1;
    case "semana":
      return 7;
    case "mes":
      return 30;
    case "ano":
      return 365;
  }
}

export function calculateDonationPeriodStats(
  allRecibidas: DonationStatEntry[],
  allEntregadas: DeliveredStatEntry[],
  periodo: PeriodoDonationStats,
  now: Date = new Date(),
): DonationPeriodSummary {
  if (periodo === "historico") {
    const recibidoMonetario = allRecibidas.reduce(
      (acc, r) => acc + (Number(r.monto_equivalente_usd) || 0),
      0,
    );
    const entregadoMonetario = allEntregadas.reduce(
      (acc, e) => acc + (Number(e.monto_equivalente) || 0),
      0,
    );
    return {
      recibidoMonetario,
      entregadoMonetario,
      entregadasCount: allEntregadas.length,
    };
  }

  const dias = getDonationPeriodDays(periodo);
  const cutoff = new Date(now);
  cutoff.setDate(now.getDate() - dias);

  const filteredRec = allRecibidas.filter((item) => {
    const dateStr = item.created_at || item.fecha;
    if (!dateStr) return false;
    return new Date(dateStr) >= cutoff;
  });

  const filteredEnt = allEntregadas.filter((item) => {
    const dateStr = item.created_at || item.fecha;
    if (!dateStr) return false;
    return new Date(dateStr) >= cutoff;
  });

  return {
    recibidoMonetario: filteredRec.reduce(
      (acc, r) => acc + (Number(r.monto_equivalente_usd) || 0),
      0,
    ),
    entregadoMonetario: filteredEnt.reduce(
      (acc, e) => acc + (Number(e.monto_equivalente) || 0),
      0,
    ),
    entregadasCount: filteredEnt.length,
  };
}

export const recibidasExportColumns: ColumnDefinition<DonacionRecibida>[] = [
  { header: "Donante / Benefactor", accessor: (r) => r.entidad_donante },
  { header: "Fecha", accessor: (r) => formatDate(r.fecha) },
  {
    header: "Artículo / Donativo",
    accessor: (r) => r.catalogo_ayudas?.nombre_articulo || "Donación General",
  },
  { header: "Detalle / Descripción", accessor: (r) => r.monto_o_cantidad },
  {
    header: "Monto Original",
    accessor: (r) =>
      r.monto_original != null && r.moneda
        ? `${r.monto_original} ${r.moneda}`
        : "—",
  },
  {
    header: "Equivalente (USD)",
    accessor: (r) =>
      r.monto_equivalente_usd != null
        ? `$ ${r.monto_equivalente_usd.toFixed(2)}`
        : "—",
  },
  { header: "Observaciones", accessor: (r) => r.observaciones || "—" },
];

export const entregadasExportColumns: ColumnDefinition<DonacionEntregada>[] = [
  {
    header: "Beneficiario",
    accessor: (e) =>
      e.pacientes ? e.pacientes.nombres : e.beneficiario_externo || "Externo",
  },
  { header: "Fecha", accessor: (e) => formatDate(e.fecha) },
  {
    header: "Artículo / Ayuda",
    accessor: (e) =>
      e.catalogo_ayudas?.nombre_articulo || "Artículo no especificado",
  },
  { header: "Cantidad", accessor: (e) => e.cantidad },
  {
    header: "Monto Original",
    accessor: (e) => `${e.monto_original} ${e.moneda}`,
  },
  {
    header: "Costo Equivalente (USD)",
    accessor: (e) => `$ ${e.monto_equivalente.toFixed(2)}`,
  },
  { header: "Soporte Físico", accessor: (e) => (e.con_soporte ? "Sí" : "No") },
  { header: "Observaciones", accessor: (e) => e.observaciones || "—" },
];
