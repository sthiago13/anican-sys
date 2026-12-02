import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../config/supabase";
import {
  type ReportFinancialPoint,
  type ReportMonthlyCategoryPoint,
  type ReportCategoryPoint,
  type ReportTopAidPoint,
  type ReportDemographicsPoint,
  type ReportsSummary,
} from "../types";
import dayjs from "dayjs";
import "dayjs/locale/es";

dayjs.locale("es");

interface ReportsSummaryRpcPayload {
  summary?: {
    total_ingresos_usd?: number;
    total_egresos_usd?: number;
    balance_neto_usd?: number;
    pacientes_unicos_beneficiados?: number;
    ayudas_totales_entregadas?: number;
  };
  financials_monthly?: Array<{
    mes?: string;
    ingresos?: number;
    egresos?: number;
  }>;
  financials_monthly_by_category?: Array<{
    mes?: string;
    categoria?: string | null;
    ingresos?: number;
    egresos?: number;
  }>;
  categories_distribution?: Array<{
    name?: string;
    value?: number;
  }>;
  top_aids?: Array<{
    nombre?: string;
    cantidad?: number;
  }>;
  pacientes_totales?: number;
  diagnostics_demographics?: Array<{
    label?: string;
    cantidad?: number;
  }>;
  sex_demographics?: Array<{
    label?: string;
    cantidad?: number;
  }>;
  age_demographics?: Array<{
    label?: string;
    cantidad?: number;
  }>;
}

const DEFAULT_SUMMARY: ReportsSummary = {
  totalIngresosUsd: 0,
  totalEgresosUsd: 0,
  balanceNetoUsd: 0,
  pacientesUnicosBeneficiados: 0,
  ayudasTotalesEntregadas: 0,
};

function formatMonthLabel(mesKey: string): string {
  const nombreMes = dayjs(`${mesKey}-01`).format("MMM YY");
  return nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1);
}

export function useReportsData() {
  // Inicializar filtros: por defecto, desde el 1 de enero del año actual hasta hoy
  const [fechaInicio, setFechaInicio] = useState<Date | null>(
    dayjs().startOf("year").toDate()
  );
  const [fechaFin, setFechaFin] = useState<Date | null>(dayjs().toDate());

  const fechaInicioParam = fechaInicio ? dayjs(fechaInicio).format("YYYY-MM-DD") : null;
  const fechaFinParam = fechaFin ? dayjs(fechaFin).format("YYYY-MM-DD") : null;

  const { data: rawReport, isLoading: loading, refetch } = useQuery<ReportsSummaryRpcPayload>({
    queryKey: ["reports_summary", fechaInicioParam, fechaFinParam],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_reports_summary", {
        p_fecha_inicio: fechaInicioParam,
        p_fecha_fin: fechaFinParam,
      });

      if (error) throw error;
      return (data ?? {}) as ReportsSummaryRpcPayload;
    },
  });

  const summary: ReportsSummary = useMemo(() => {
    const s = rawReport?.summary;
    if (!s) return DEFAULT_SUMMARY;

    const totalIngresosUsd = Number(s.total_ingresos_usd) || 0;
    const totalEgresosUsd = Number(s.total_egresos_usd) || 0;
    return {
      totalIngresosUsd,
      totalEgresosUsd,
      balanceNetoUsd: Number(s.balance_neto_usd ?? totalIngresosUsd - totalEgresosUsd) || 0,
      pacientesUnicosBeneficiados: Number(s.pacientes_unicos_beneficiados) || 0,
      ayudasTotalesEntregadas: Number(s.ayudas_totales_entregadas) || 0,
    };
  }, [rawReport]);

  const financialsChartData: ReportFinancialPoint[] = useMemo(() => {
    return (rawReport?.financials_monthly ?? [])
      .filter((item): item is { mes: string; ingresos?: number; egresos?: number } => Boolean(item.mes))
      .map((item) => ({
        periodo: formatMonthLabel(item.mes),
        ingresos: Number(item.ingresos) || 0,
        egresos: Number(item.egresos) || 0,
      }));
  }, [rawReport]);

  const financialsByCategoryData: ReportMonthlyCategoryPoint[] = useMemo(() => {
    return (rawReport?.financials_monthly_by_category ?? [])
      .filter((item): item is { mes: string; categoria?: string | null; ingresos?: number; egresos?: number } =>
        Boolean(item.mes)
      )
      .map((item) => ({
        mes: item.mes,
        categoria: item.categoria ?? null,
        ingresos: Number(item.ingresos) || 0,
        egresos: Number(item.egresos) || 0,
      }));
  }, [rawReport]);

  const categoriesChartData: ReportCategoryPoint[] = useMemo(() => {
    return (rawReport?.categories_distribution ?? []).map((item) => ({
      name: item.name || "Sin categoría",
      value: Number(item.value) || 0,
    }));
  }, [rawReport]);

  const topAidsChartData: ReportTopAidPoint[] = useMemo(() => {
    return (rawReport?.top_aids ?? []).map((item) => ({
      nombre: item.nombre || "Desconocido",
      cantidad: Number(item.cantidad) || 0,
    }));
  }, [rawReport]);

  const diagnosticsDemographics: ReportDemographicsPoint[] = useMemo(() => {
    return (rawReport?.diagnostics_demographics ?? []).map((item) => ({
      label: item.label || "Sin diagnóstico",
      cantidad: Number(item.cantidad) || 0,
    }));
  }, [rawReport]);

  const sexDemographics: ReportDemographicsPoint[] = useMemo(() => {
    return (rawReport?.sex_demographics ?? []).map((item) => ({
      label: item.label || "No especificado",
      cantidad: Number(item.cantidad) || 0,
    }));
  }, [rawReport]);

  const ageDemographics: ReportDemographicsPoint[] = useMemo(() => {
    return (rawReport?.age_demographics ?? []).map((item) => ({
      label: item.label || "",
      cantidad: Number(item.cantidad) || 0,
    }));
  }, [rawReport]);

  const pacientesTotales = Number(rawReport?.pacientes_totales) || 0;

  return {
    loading,
    fechaInicio,
    fechaFin,
    setFechaInicio,
    setFechaFin,
    summary,
    financialsChartData,
    financialsByCategoryData,
    categoriesChartData,
    topAidsChartData,
    diagnosticsDemographics,
    sexDemographics,
    ageDemographics,
    pacientesTotales,
    refetch,
  };
}
