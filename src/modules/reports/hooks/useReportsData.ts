import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../config/supabase";
import {
  type DonacionRecibida,
  type DonacionEntregada,
} from "../../donations/types";
import { type Paciente } from "../../patients/types";
import {
  type ReportFinancialPoint,
  type ReportCategoryPoint,
  type ReportTopAidPoint,
  type ReportDemographicsPoint,
  type ReportsSummary,
} from "../types";
import dayjs from "dayjs";
import "dayjs/locale/es";

dayjs.locale("es");

interface RawPacienteReportRow {
  id: string;
  nombres: string;
  apellidos: string;
  fecha_nacimiento: string;
  sexo: string | null;
  estado: Paciente["estado"];
  created_at: string;
  diagnosticos: { nombre: string } | { nombre: string }[] | null;
}

async function fetchReportsDataset() {
  const [recRes, entRes, pacRes] = await Promise.all([
    supabase.from("donaciones_recibidas").select(`
      *,
      catalogo_ayudas (
        nombre_articulo,
        categoria
      )
    `),
    supabase.from("donaciones_entregadas").select(`
      *,
      pacientes (
        nombres,
        apellidos
      ),
      catalogo_ayudas (
        nombre_articulo,
        categoria
      )
    `),
    supabase.from("pacientes").select(`
      id,
      nombres,
      apellidos,
      fecha_nacimiento,
      sexo,
      estado,
      created_at,
      diagnosticos (
        nombre
      )
    `),
  ]);

  if (recRes.error) throw recRes.error;
  if (entRes.error) throw entRes.error;
  if (pacRes.error) throw pacRes.error;

  const mappedPacientes: Paciente[] = (
    (pacRes.data as unknown as RawPacienteReportRow[] | null) ?? []
  ).map((pac) => {
    const diag = Array.isArray(pac.diagnosticos)
      ? pac.diagnosticos[0]
      : pac.diagnosticos;

    return {
      id: pac.id,
      nombres: pac.nombres,
      apellidos: pac.apellidos,
      fecha_nacimiento: pac.fecha_nacimiento,
      sexo: pac.sexo || undefined,
      estado: pac.estado,
      created_at: pac.created_at,
      representante_nombre: "—",
      diagnostico_nombre: diag ? diag.nombre : "Sin diagnóstico",
    };
  });

  return {
    recibidas: (recRes.data || []) as DonacionRecibida[],
    entregadas: (entRes.data || []) as unknown as DonacionEntregada[],
    pacientes: mappedPacientes,
  };
}

export function useReportsData() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["reports_data"],
    queryFn: fetchReportsDataset,
  });

  const recibidas = useMemo(() => data?.recibidas ?? [], [data?.recibidas]);
  const entregadas = useMemo(() => data?.entregadas ?? [], [data?.entregadas]);
  const pacientes = useMemo(() => data?.pacientes ?? [], [data?.pacientes]);

  // Inicializar filtros: por defecto, desde el 1 de enero del año actual hasta hoy
  const [fechaInicio, setFechaInicio] = useState<Date | null>(
    dayjs().startOf("year").toDate(),
  );
  const [fechaFin, setFechaFin] = useState<Date | null>(dayjs().toDate());

  // -------------------------------------------------------------
  // DATOS FILTRADOS EN MEMORIA (REACTIVOS)
  // -------------------------------------------------------------

  const filtradasRecibidas = useMemo(() => {
    return recibidas.filter((item) => {
      if (!item.fecha) return false;
      const fechaItem = dayjs(item.fecha);
      if (fechaInicio && fechaItem.isBefore(dayjs(fechaInicio).startOf("day")))
        return false;
      if (fechaFin && fechaItem.isAfter(dayjs(fechaFin).endOf("day")))
        return false;
      return true;
    });
  }, [recibidas, fechaInicio, fechaFin]);

  const filtradasEntregadas = useMemo(() => {
    return entregadas.filter((item) => {
      if (!item.fecha) return false;
      const fechaItem = dayjs(item.fecha);
      if (fechaInicio && fechaItem.isBefore(dayjs(fechaInicio).startOf("day")))
        return false;
      if (fechaFin && fechaItem.isAfter(dayjs(fechaFin).endOf("day")))
        return false;
      return true;
    });
  }, [entregadas, fechaInicio, fechaFin]);

  // -------------------------------------------------------------
  // PROCESAMIENTO: Resumen Ejecutivo KPIs
  // -------------------------------------------------------------

  const summary: ReportsSummary = useMemo(() => {
    const totalIngresosUsd = filtradasRecibidas.reduce(
      (sum, item) => sum + (Number(item.monto_equivalente_usd) || 0),
      0,
    );

    const totalEgresosUsd = filtradasEntregadas.reduce(
      (sum, item) => sum + (Number(item.monto_equivalente) || 0),
      0,
    );

    const pacientesIds = new Set(
      filtradasEntregadas
        .map((item) => item.id_paciente)
        .filter((id): id is string => !!id),
    );

    const ayudasTotalesEntregadas = filtradasEntregadas.reduce(
      (sum, item) => sum + (Number(item.cantidad) || 0),
      0,
    );

    return {
      totalIngresosUsd,
      totalEgresosUsd,
      balanceNetoUsd: totalIngresosUsd - totalEgresosUsd,
      pacientesUnicosBeneficiados: pacientesIds.size,
      ayudasTotalesEntregadas,
    };
  }, [filtradasRecibidas, filtradasEntregadas]);

  // -------------------------------------------------------------
  // PROCESAMIENTO: Evolución Financiera Histórica (Mensual)
  // -------------------------------------------------------------

  const financialsChartData: ReportFinancialPoint[] = useMemo(() => {
    const dataMap: Record<string, { ingresos: number; egresos: number }> = {};

    filtradasRecibidas.forEach((item) => {
      if (!item.fecha) return;
      const mesStr = dayjs(item.fecha).format("YYYY-MM");
      if (!dataMap[mesStr]) {
        dataMap[mesStr] = { ingresos: 0, egresos: 0 };
      }
      dataMap[mesStr].ingresos += Number(item.monto_equivalente_usd) || 0;
    });

    filtradasEntregadas.forEach((item) => {
      if (!item.fecha) return;
      const mesStr = dayjs(item.fecha).format("YYYY-MM");
      if (!dataMap[mesStr]) {
        dataMap[mesStr] = { ingresos: 0, egresos: 0 };
      }
      dataMap[mesStr].egresos += Number(item.monto_equivalente) || 0;
    });

    return Object.keys(dataMap)
      .sort()
      .map((key) => {
        const nombreMes = dayjs(`${key}-01`).format("MMM YY");
        return {
          periodo: nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1),
          ingresos: Number(dataMap[key].ingresos.toFixed(2)),
          egresos: Number(dataMap[key].egresos.toFixed(2)),
        };
      });
  }, [filtradasRecibidas, filtradasEntregadas]);

  // -------------------------------------------------------------
  // PROCESAMIENTO: Egresos por Categoría de Ayudas
  // -------------------------------------------------------------

  const categoriesChartData: ReportCategoryPoint[] = useMemo(() => {
    const dataMap: Record<string, number> = {};

    filtradasEntregadas.forEach((item) => {
      const categoria = item.catalogo_ayudas?.categoria || "Sin categoría";
      if (!dataMap[categoria]) {
        dataMap[categoria] = 0;
      }
      dataMap[categoria] += Number(item.monto_equivalente) || 0;
    });

    return Object.keys(dataMap)
      .map((key) => ({
        name: key,
        value: Number(dataMap[key].toFixed(2)),
      }))
      .sort((a, b) => b.value - a.value);
  }, [filtradasEntregadas]);

  // -------------------------------------------------------------
  // PROCESAMIENTO: Top 5 Ayudas más Entregadas (Volumen)
  // -------------------------------------------------------------

  const topAidsChartData: ReportTopAidPoint[] = useMemo(() => {
    const dataMap: Record<string, number> = {};

    filtradasEntregadas.forEach((item) => {
      const nombreArticulo =
        item.catalogo_ayudas?.nombre_articulo || "Desconocido";
      if (!dataMap[nombreArticulo]) {
        dataMap[nombreArticulo] = 0;
      }
      dataMap[nombreArticulo] += Number(item.cantidad) || 0;
    });

    return Object.keys(dataMap)
      .map((key) => ({
        nombre: key,
        cantidad: dataMap[key],
      }))
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 5);
  }, [filtradasEntregadas]);

  // -------------------------------------------------------------
  // PROCESAMIENTO: Demografía de Pacientes (General / Activos)
  // -------------------------------------------------------------

  const activos = useMemo(
    () => pacientes.filter((p) => p.estado === "Activo"),
    [pacientes],
  );

  const diagnosticsDemographics: ReportDemographicsPoint[] = useMemo(() => {
    const dataMap: Record<string, number> = {};

    activos.forEach((p) => {
      const diag = p.diagnostico_nombre || "Sin diagnóstico";
      if (!dataMap[diag]) {
        dataMap[diag] = 0;
      }
      dataMap[diag]++;
    });

    return Object.keys(dataMap)
      .map((key) => ({
        label: key,
        cantidad: dataMap[key],
      }))
      .sort((a, b) => b.cantidad - a.cantidad);
  }, [activos]);

  const sexDemographics: ReportDemographicsPoint[] = useMemo(() => {
    const dataMap: Record<string, number> = {};

    activos.forEach((p) => {
      const sexo = p.sexo || "No especificado";
      if (!dataMap[sexo]) {
        dataMap[sexo] = 0;
      }
      dataMap[sexo]++;
    });

    return Object.keys(dataMap).map((key) => ({
      label: key,
      cantidad: dataMap[key],
    }));
  }, [activos]);

  const ageDemographics: ReportDemographicsPoint[] = useMemo(() => {
    const rangos = {
      "0-2 años": 0,
      "3-5 años": 0,
      "6-12 años": 0,
      "13-17 años": 0,
      "18+ años": 0,
    };

    const hoy = dayjs();

    activos.forEach((p) => {
      if (!p.fecha_nacimiento) return;
      const edad = hoy.diff(dayjs(p.fecha_nacimiento), "year");

      if (edad <= 2) rangos["0-2 años"]++;
      else if (edad <= 5) rangos["3-5 años"]++;
      else if (edad <= 12) rangos["6-12 años"]++;
      else if (edad <= 17) rangos["13-17 años"]++;
      else rangos["18+ años"]++;
    });

    return Object.keys(rangos).map((key) => ({
      label: key,
      cantidad: rangos[key as keyof typeof rangos],
    }));
  }, [activos]);

  return {
    loading: isLoading,
    fechaInicio,
    fechaFin,
    setFechaInicio,
    setFechaFin,
    summary,
    financialsChartData,
    categoriesChartData,
    topAidsChartData,
    diagnosticsDemographics,
    sexDemographics,
    ageDemographics,
    pacientesTotales: activos.length,
    filtradasRecibidas,
    filtradasEntregadas,
    refetch,
  };
}
