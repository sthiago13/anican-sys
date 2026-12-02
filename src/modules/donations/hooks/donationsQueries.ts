import { supabase } from "../../../config/supabase";
import { formatLocalDate } from "../../../utils/date";
import {
  type EntregadasFilters,
  type PendientesFilters,
  type RecibidasFilters,
} from "../types";

const DONACIONES_PENDIENTES_SELECT_FIELDS = `
  *,
  catalogo_ayudas (
    nombre_articulo,
    categoria
  )
`;

const DONACIONES_RECIBIDAS_SELECT_FIELDS = `
  *,
  catalogo_ayudas (
    nombre_articulo,
    categoria
  )
`;

const DONACIONES_ENTREGADAS_SELECT_FIELDS = `
  *,
  pacientes (
    nombres
  ),
  catalogo_ayudas (
    nombre_articulo,
    categoria
  )
`;

export async function fetchFilteredDonacionesPendientes({
  searchPendientes,
  filtersPendientes,
  pagePendientes,
  pageSize,
  countExact = false,
}: {
  searchPendientes?: string;
  filtersPendientes?: PendientesFilters;
  pagePendientes?: number;
  pageSize?: number;
  countExact?: boolean;
}) {
  let query = supabase
    .from("donaciones_pendientes")
    .select(
      DONACIONES_PENDIENTES_SELECT_FIELDS,
      countExact ? { count: "exact" } : undefined,
    );

  if (searchPendientes?.trim()) {
    const search = searchPendientes.trim();
    query = query.or(
      `entidad_donante.ilike.%${search}%,observaciones.ilike.%${search}%,referencia.ilike.%${search}%`,
    );
  }

  if (filtersPendientes) {
    if (filtersPendientes.estado && filtersPendientes.estado !== "Todos") {
      query = query.eq("estado", filtersPendientes.estado);
    } else if (!filtersPendientes.estado) {
      query = query.eq("estado", "Pendiente");
    }

    if (
      filtersPendientes.fechaRango &&
      filtersPendientes.fechaRango[0] &&
      filtersPendientes.fechaRango[1]
    ) {
      const start = formatLocalDate(filtersPendientes.fechaRango[0]);
      const end = formatLocalDate(filtersPendientes.fechaRango[1]);
      query = query.gte("fecha", start).lte("fecha", end);
    }
  } else {
    query = query.eq("estado", "Pendiente");
  }

  query = query.order("created_at", { ascending: false });

  if (pagePendientes !== undefined && pageSize !== undefined) {
    const from = (pagePendientes - 1) * pageSize;
    const to = pagePendientes * pageSize - 1;
    query = query.range(from, to);
  }

  return await query;
}

export async function fetchFilteredDonacionesRecibidas({
  searchRecibidas,
  filtersRecibidas,
  pageRecibidas,
  pageSize,
  countExact = false,
}: {
  searchRecibidas?: string;
  filtersRecibidas?: RecibidasFilters;
  pageRecibidas?: number;
  pageSize?: number;
  countExact?: boolean;
}) {
  let query = supabase
    .from("donaciones_recibidas")
    .select(
      DONACIONES_RECIBIDAS_SELECT_FIELDS,
      countExact ? { count: "exact" } : undefined,
    );

  if (searchRecibidas?.trim()) {
    const search = searchRecibidas.trim();
    query = query.ilike("entidad_donante", `%${search}%`);
  }

  if (filtersRecibidas) {
    if (filtersRecibidas.ayuda && filtersRecibidas.ayuda !== "Todos") {
      query = query.eq("id_ayuda", filtersRecibidas.ayuda);
    }

    if (
      filtersRecibidas.fechaRango &&
      filtersRecibidas.fechaRango[0] &&
      filtersRecibidas.fechaRango[1]
    ) {
      const start = formatLocalDate(filtersRecibidas.fechaRango[0]);
      const end = formatLocalDate(filtersRecibidas.fechaRango[1]);
      query = query.gte("fecha", start).lte("fecha", end);
    }
  }

  query = query.order("fecha", { ascending: false });

  if (pageRecibidas !== undefined && pageSize !== undefined) {
    const from = (pageRecibidas - 1) * pageSize;
    const to = pageRecibidas * pageSize - 1;
    query = query.range(from, to);
  }

  return await query;
}

export async function fetchFilteredDonacionesEntregadas({
  searchEntregadas,
  filtersEntregadas,
  pageEntregadas,
  pageSize,
  countExact = false,
}: {
  searchEntregadas?: string;
  filtersEntregadas?: EntregadasFilters;
  pageEntregadas?: number;
  pageSize?: number;
  countExact?: boolean;
}) {
  let query = supabase
    .from("donaciones_entregadas")
    .select(
      DONACIONES_ENTREGADAS_SELECT_FIELDS,
      countExact ? { count: "exact" } : undefined,
    );

  if (searchEntregadas?.trim()) {
    const search = searchEntregadas.trim();

    const [{ data: pacs }, { data: ayudasData }] = await Promise.all([
      supabase.from("pacientes").select("id").ilike("nombres", `%${search}%`),
      supabase
        .from("catalogo_ayudas")
        .select("id")
        .ilike("nombre_articulo", `%${search}%`),
    ]);

    const pacIds = pacs?.map((p) => p.id) || [];
    const ayudaIds = ayudasData?.map((a) => a.id) || [];

    let orConditions = `beneficiario_externo.ilike.%${search}%,observaciones.ilike.%${search}%`;
    if (pacIds.length > 0) {
      orConditions += `,id_paciente.in.(${pacIds.join(",")})`;
    }
    if (ayudaIds.length > 0) {
      orConditions += `,id_ayuda.in.(${ayudaIds.join(",")})`;
    }
    query = query.or(orConditions);
  }

  if (filtersEntregadas) {
    if (filtersEntregadas.ayuda && filtersEntregadas.ayuda !== "Todos") {
      query = query.eq("id_ayuda", filtersEntregadas.ayuda);
    }

    if (filtersEntregadas.tipoBeneficiario === "Paciente") {
      query = query.not("id_paciente", "is", null);
    } else if (filtersEntregadas.tipoBeneficiario === "Externo") {
      query = query.is("id_paciente", null);
    }

    if (filtersEntregadas.conSoporte === "Con Soporte") {
      query = query.eq("con_soporte", true);
    } else if (filtersEntregadas.conSoporte === "Sin Soporte") {
      query = query.eq("con_soporte", false);
    }

    if (
      filtersEntregadas.fechaRango &&
      filtersEntregadas.fechaRango[0] &&
      filtersEntregadas.fechaRango[1]
    ) {
      const start = formatLocalDate(filtersEntregadas.fechaRango[0]);
      const end = formatLocalDate(filtersEntregadas.fechaRango[1]);
      query = query.gte("fecha", start).lte("fecha", end);
    }
  }

  query = query.order("fecha", { ascending: false });

  if (pageEntregadas !== undefined && pageSize !== undefined) {
    const from = (pageEntregadas - 1) * pageSize;
    const to = pageEntregadas * pageSize - 1;
    query = query.range(from, to);
  }

  return await query;
}
