import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../config/supabase";
import { useAuth } from "../../auth/hooks/useAuth";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { 
  type DonacionRecibida, 
  type DonacionEntregada, 
  type DonacionPendiente,
  type DonacionPendienteEdicion,
  type DestinoDonacionPublico,
  type DonationsStats,
  type DonationsPeriodKey,
  type DonationPeriodStats,
  type RecibidasFilters, 
  type EntregadasFilters,
  type PendientesFilters 
} from "../types";

interface DonationsStatsRpcPeriod {
  recibido_monetario?: number;
  entregado_monetario?: number;
  entregadas_count?: number;
}

interface DonationsStatsRpcResponse {
  total_recibido_monetario?: number;
  total_entregado_monetario?: number;
  total_recibidas_count?: number;
  total_entregadas_count?: number;
  por_periodo?: Partial<Record<DonationsPeriodKey, DonationsStatsRpcPeriod>>;
}

const EMPTY_PERIOD_STATS: DonationPeriodStats = {
  recibidoMonetario: 0,
  entregadoMonetario: 0,
  entregadasCount: 0,
};

const DEFAULT_DONATIONS_STATS: DonationsStats = {
  totalEntregadoMonetario: 0,
  totalRecibidoMonetario: 0,
  totalRecibidasCount: 0,
  totalEntregadasCount: 0,
  porPeriodo: {
    dia: EMPTY_PERIOD_STATS,
    semana: EMPTY_PERIOD_STATS,
    mes: EMPTY_PERIOD_STATS,
    ano: EMPTY_PERIOD_STATS,
    historico: EMPTY_PERIOD_STATS,
  },
};

function mapPeriodStats(raw?: DonationsStatsRpcPeriod): DonationPeriodStats {
  return {
    recibidoMonetario: Number(raw?.recibido_monetario) || 0,
    entregadoMonetario: Number(raw?.entregado_monetario) || 0,
    entregadasCount: Number(raw?.entregadas_count) || 0,
  };
}

interface UseDonationsParams {
  pageRecibidas: number;
  pageEntregadas: number;
  pagePendientes?: number;
  pageSize: number;
  searchRecibidas: string;
  searchEntregadas: string;
  searchPendientes?: string;
  filtersRecibidas?: RecibidasFilters;
  filtersEntregadas?: EntregadasFilters;
  filtersPendientes?: PendientesFilters;
}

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

const formatLocalDate = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

async function fetchFilteredDonacionesPendientes({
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
    .select(DONACIONES_PENDIENTES_SELECT_FIELDS, countExact ? { count: "exact" } : undefined);

  if (searchPendientes?.trim()) {
    const search = searchPendientes.trim();
    query = query.or(`entidad_donante.ilike.%${search}%,observaciones.ilike.%${search}%,referencia.ilike.%${search}%`);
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

async function fetchFilteredDonacionesRecibidas({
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
    .select(DONACIONES_RECIBIDAS_SELECT_FIELDS, countExact ? { count: "exact" } : undefined);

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

async function fetchFilteredDonacionesEntregadas({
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
    .select(DONACIONES_ENTREGADAS_SELECT_FIELDS, countExact ? { count: "exact" } : undefined);

  if (searchEntregadas?.trim()) {
    const search = searchEntregadas.trim();

    const { data: pacs } = await supabase
      .from("pacientes")
      .select("id")
      .ilike("nombres", `%${search}%`);

    const { data: ayudasData } = await supabase
      .from("catalogo_ayudas")
      .select("id")
      .ilike("nombre_articulo", `%${search}%`);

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

export function useDonations({
  pageRecibidas,
  pageEntregadas,
  pagePendientes = 1,
  pageSize,
  searchRecibidas,
  searchEntregadas,
  searchPendientes = "",
  filtersRecibidas,
  filtersEntregadas,
  filtersPendientes,
}: UseDonationsParams) {
  const { user } = useAuth();
  const { canViewPendingDonations } = usePermissions();
  const queryClient = useQueryClient();

  // 1. Query para Catálogo de Ayudas
  const { data: ayudas = [] } = useQuery({
    queryKey: ["catalogo_ayudas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("catalogo_ayudas")
        .select("id, nombre_articulo, categoria")
        .order("nombre_articulo", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 10,
  });

  const { data: destinosDonacion = [] } = useQuery({
    queryKey: ["destinos_donacion_publicos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("destinos_donacion_publicos")
        .select("id, nombre, descripcion, emoji, orden, activo")
        .eq("activo", true)
        .order("orden", { ascending: true });

      if (error) throw error;
      return (data || []) as DestinoDonacionPublico[];
    },
    staleTime: 1000 * 60 * 10,
  });

  // 2. Query para KPIs agregados globales y por período vía RPC
  const { data: stats = DEFAULT_DONATIONS_STATS, isLoading: loadingStats } = useQuery<DonationsStats>({
    queryKey: ["donations_stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_donations_stats");

      if (error) throw error;

      const raw = (data ?? {}) as DonationsStatsRpcResponse;
      const porPeriodoRaw = raw.por_periodo ?? {};

      return {
        totalRecibidoMonetario: Number(raw.total_recibido_monetario) || 0,
        totalEntregadoMonetario: Number(raw.total_entregado_monetario) || 0,
        totalRecibidasCount: Number(raw.total_recibidas_count) || 0,
        totalEntregadasCount: Number(raw.total_entregadas_count) || 0,
        porPeriodo: {
          dia: mapPeriodStats(porPeriodoRaw.dia),
          semana: mapPeriodStats(porPeriodoRaw.semana),
          mes: mapPeriodStats(porPeriodoRaw.mes),
          ano: mapPeriodStats(porPeriodoRaw.ano),
          historico: mapPeriodStats(porPeriodoRaw.historico),
        },
      };
    },
  });

  // 3. Query para Donaciones Recibidas (Paginadas y Filtradas)
  const { data: recibidasData, isLoading: loadingRecibidas } = useQuery({
    queryKey: ["donaciones_recibidas", { pageRecibidas, pageSize, searchRecibidas, filtersRecibidas }],
    queryFn: async () => {
      const { data, count, error } = await fetchFilteredDonacionesRecibidas({
        searchRecibidas,
        filtersRecibidas,
        pageRecibidas,
        pageSize,
        countExact: true,
      });

      if (error) throw error;

      return {
        recibidas: (data || []) as DonacionRecibida[],
        count: count || 0,
      };
    },
    placeholderData: (previousData) => previousData,
  });

  // 4. Query para Donaciones Entregadas (Paginadas y Filtradas)
  const { data: entregadasData, isLoading: loadingEntregadas } = useQuery({
    queryKey: ["donaciones_entregadas", { pageEntregadas, pageSize, searchEntregadas, filtersEntregadas }],
    queryFn: async () => {
      const { data, count, error } = await fetchFilteredDonacionesEntregadas({
        searchEntregadas,
        filtersEntregadas,
        pageEntregadas,
        pageSize,
        countExact: true,
      });

      if (error) throw error;

      return {
        entregadas: (data || []) as unknown as DonacionEntregada[],
        count: count || 0,
      };
    },
    placeholderData: (previousData) => previousData,
  });

  // 5. Query para Donaciones Pendientes (Paginadas y Filtradas)
  const { data: pendientesData, isLoading: loadingPendientes } = useQuery({
    queryKey: ["donaciones_pendientes", { pagePendientes, pageSize, searchPendientes, filtersPendientes }],
    enabled: canViewPendingDonations,
    queryFn: async () => {
      const { data, count, error } = await fetchFilteredDonacionesPendientes({
        searchPendientes,
        filtersPendientes,
        pagePendientes,
        pageSize,
        countExact: true,
      });

      if (error) throw error;

      return {
        pendientes: (data || []) as unknown as DonacionPendiente[],
        count: count || 0,
      };
    },
    placeholderData: (previousData) => previousData,
  });

  // Query para obtener el badge count de donaciones pendientes sin revisar ('Pendiente')
  const { data: pendingBadgeCount = 0 } = useQuery({
    queryKey: ["donaciones_pendientes_badge_count"],
    enabled: canViewPendingDonations,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("donaciones_pendientes")
        .select("id", { count: "exact", head: true })
        .eq("estado", "Pendiente");

      if (error) throw error;
      return count || 0;
    },
    refetchInterval: 30000,
  });

  // Mutación para aprobar una donación pendiente
  const aprobarPendienteMutation = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      if (!user?.id) {
        throw new Error("La sesión del usuario no está disponible.");
      }

      const { error } = await supabase.rpc("aprobar_donacion_pendiente", {
        p_id_pendiente: id,
        p_registrado_por: user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["donaciones_pendientes"] });
      void queryClient.invalidateQueries({ queryKey: ["donaciones_pendientes_badge_count"] });
      void queryClient.invalidateQueries({ queryKey: ["donaciones_recibidas"] });
      void queryClient.invalidateQueries({ queryKey: ["donations_stats"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard_metrics"] });
      void queryClient.invalidateQueries({ queryKey: ["reports_summary"] });
    },
  });

  // Mutación para rechazar una donación pendiente
  const rechazarPendienteMutation = useMutation({
    mutationFn: async ({ id, motivo }: { id: string; motivo?: string }) => {
      if (!user?.id) {
        throw new Error("La sesión del usuario no está disponible.");
      }

      const { error } = await supabase.rpc("rechazar_donacion_pendiente", {
        p_id_pendiente: id,
        p_registrado_por: user.id,
        p_motivo: motivo || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["donaciones_pendientes"] });
      void queryClient.invalidateQueries({ queryKey: ["donaciones_pendientes_badge_count"] });
      void queryClient.invalidateQueries({ queryKey: ["donations_stats"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard_metrics"] });
      void queryClient.invalidateQueries({ queryKey: ["reports_summary"] });
    },
  });

  const editarPendienteMutation = useMutation({
    mutationFn: async ({ id, edicion }: { id: string; edicion: DonacionPendienteEdicion }) => {
      if (!user?.id) {
        throw new Error("La sesión del usuario no está disponible.");
      }

      const { error } = await supabase.rpc("actualizar_donacion_pendiente", {
        p_id_pendiente: id,
        p_registrado_por: user.id,
        p_fecha: edicion.fecha,
        p_entidad_donante: edicion.entidad_donante,
        p_metodo_ingreso: edicion.metodo_ingreso || null,
        p_monto_o_cantidad: edicion.monto_o_cantidad,
        p_moneda: edicion.moneda,
        p_monto_original: edicion.monto_original,
        p_referencia: edicion.referencia || null,
        p_destino_donacion_id: edicion.destino_donacion_id,
        p_destino_donacion: edicion.destino_donacion || null,
        p_observaciones: edicion.observaciones || null,
        p_motivo: edicion.motivo || null,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["donaciones_pendientes"] });
      void queryClient.invalidateQueries({ queryKey: ["donaciones_pendientes_badge_count"] });
    },
  });

  // 4. Mutación para guardar donación recibida
  const saveRecibidaMutation = useMutation({
    mutationFn: async (vars: {
      fecha: string;
      entidadDonante: string;
      montoOCantidad: string;
      observaciones: string;
      moneda: string;
      montoOriginal: number | null;
      tasaCambio: number | null;
      montoEquivalenteUsd: number | null;
      idAyuda: string;
    }) => {
      const { error } = await supabase.from("donaciones_recibidas").insert([
        {
          fecha: vars.fecha,
          entidad_donante: vars.entidadDonante.trim(),
          monto_o_cantidad: vars.montoOCantidad.trim(),
          observaciones: vars.observaciones.trim() || null,
          registrado_por: user?.id || null,
          moneda: vars.moneda,
          monto_original: vars.montoOriginal,
          tasa_cambio: vars.tasaCambio,
          monto_equivalente_usd: vars.montoEquivalenteUsd,
          id_ayuda: vars.idAyuda,
        },
      ]);

      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["donaciones_recibidas"] });
      void queryClient.invalidateQueries({ queryKey: ["donations_stats"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard_metrics"] });
      void queryClient.invalidateQueries({ queryKey: ["reports_summary"] });
    },
  });

  // 5. Mutación para guardar donación entregada
  const saveEntregadaMutation = useMutation({
    mutationFn: async (vars: {
      fecha: string;
      idPaciente: string | null;
      beneficiarioExterno: string | null;
      idAyuda: string;
      cantidad: number;
      montoEquivalente: number;
      conSoporte: boolean;
      observaciones: string;
      moneda: string;
      montoOriginal: number;
      tasaCambio: number;
    }) => {
      const { error } = await supabase.from("donaciones_entregadas").insert([
        {
          fecha: vars.fecha,
          id_paciente: vars.idPaciente || null,
          beneficiario_externo: vars.beneficiarioExterno?.trim() || null,
          id_ayuda: vars.idAyuda,
          cantidad: vars.cantidad,
          monto_equivalente: vars.montoEquivalente,
          con_soporte: vars.conSoporte,
          observaciones: vars.observaciones.trim() || null,
          registrado_por: user?.id || null,
          moneda: vars.moneda,
          monto_original: vars.montoOriginal,
          tasa_cambio: vars.tasaCambio,
        },
      ]);

      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["donaciones_entregadas"] });
      void queryClient.invalidateQueries({ queryKey: ["donations_stats"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard_metrics"] });
      void queryClient.invalidateQueries({ queryKey: ["reports_summary"] });
    },
  });

  const handleSaveRecibida = async (
    fecha: string,
    entidadDonante: string,
    montoOCantidad: string,
    observaciones: string,
    moneda: string,
    montoOriginal: number | null,
    tasaCambio: number | null,
    montoEquivalenteUsd: number | null,
    idAyuda: string
  ) => {
    await saveRecibidaMutation.mutateAsync({
      fecha,
      entidadDonante,
      montoOCantidad,
      observaciones,
      moneda,
      montoOriginal,
      tasaCambio,
      montoEquivalenteUsd,
      idAyuda,
    });
  };

  const handleSaveEntregada = async (
    fecha: string,
    idPaciente: string | null,
    beneficiarioExterno: string | null,
    idAyuda: string,
    cantidad: number,
    montoEquivalente: number,
    conSoporte: boolean,
    observaciones: string,
    moneda: string,
    montoOriginal: number,
    tasaCambio: number
  ) => {
    await saveEntregadaMutation.mutateAsync({
      fecha,
      idPaciente,
      beneficiarioExterno,
      idAyuda,
      cantidad,
      montoEquivalente,
      conSoporte,
      observaciones,
      moneda,
      montoOriginal,
      tasaCambio,
    });
  };

  const handleAprobarPendiente = async (id: string) => {
    await aprobarPendienteMutation.mutateAsync({ id });
  };

  const handleRechazarPendiente = async (id: string, motivo?: string) => {
    await rechazarPendienteMutation.mutateAsync({ id, motivo });
  };

  const handleEditarPendiente = async (id: string, edicion: DonacionPendienteEdicion) => {
    await editarPendienteMutation.mutateAsync({ id, edicion });
  };

  // Obtener donaciones recibidas filtradas sin paginación
  const fetchExportRecibidas = async (): Promise<DonacionRecibida[]> => {
    const { data, error } = await fetchFilteredDonacionesRecibidas({
      searchRecibidas,
      filtersRecibidas,
    });

    if (error) throw error;
    return (data || []) as DonacionRecibida[];
  };

  // Obtener donaciones entregadas filtradas sin paginación
  const fetchExportEntregadas = async (): Promise<DonacionEntregada[]> => {
    const { data, error } = await fetchFilteredDonacionesEntregadas({
      searchEntregadas,
      filtersEntregadas,
    });

    if (error) throw error;
    return (data || []) as unknown as DonacionEntregada[];
  };

  const recibidas = recibidasData?.recibidas || [];
  const totalCountRecibidas = recibidasData?.count || 0;
  const totalPagesRecibidas = Math.ceil(totalCountRecibidas / pageSize);

  const entregadas = entregadasData?.entregadas || [];
  const totalCountEntregadas = entregadasData?.count || 0;
  const totalPagesEntregadas = Math.ceil(totalCountEntregadas / pageSize);

  const pendientes = pendientesData?.pendientes || [];
  const totalCountPendientes = pendientesData?.count || 0;
  const totalPagesPendientes = Math.ceil(totalCountPendientes / pageSize);

  const loading =
    loadingStats ||
    loadingRecibidas ||
    loadingEntregadas ||
    loadingPendientes ||
    saveRecibidaMutation.isPending ||
    saveEntregadaMutation.isPending ||
    aprobarPendienteMutation.isPending ||
    rechazarPendienteMutation.isPending ||
    editarPendienteMutation.isPending;

  return {
    recibidas,
    entregadas,
    pendientes,
    pendingBadgeCount,
    totalCountPendientes,
    totalPagesPendientes,
    ayudas,
    destinosDonacion,
    loading,
    totalCountRecibidas,
    totalPagesRecibidas,
    totalCountEntregadas,
    totalPagesEntregadas,
    stats,
    handleSaveRecibida,
    handleSaveEntregada,
    handleAprobarPendiente,
    handleRechazarPendiente,
    handleEditarPendiente,
    fetchExportRecibidas,
    fetchExportEntregadas,
  };
}
