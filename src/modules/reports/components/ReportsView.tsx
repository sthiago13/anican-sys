import React from "react";
import {
  Stack,
  Title,
  Text,
  Grid,
  Divider,
  Group,
  Button,
  Center,
  Loader,
  Box,
  Card,
} from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import {
  IconPrinter,
  IconFileSpreadsheet,
  IconCalendar,
  IconTrendingUp,
  IconTrendingDown,
  IconHeartHandshake,
  IconCash,
  IconClipboardList,
  IconUsers,
} from "@tabler/icons-react";
import { StatCard } from "../../../components/UI/StatCard";
import { PageTitle } from "../../../components/UI/PageTitle";
import { useReportsData } from "../hooks/useReportsData";
import { useBranding } from "../../settings/hooks/useBranding";
import { FinancialsChart } from "./FinancialsChart";
import { DistributionChart } from "./DistributionChart";
import { DemographicsChart } from "./DemographicsChart";
import dayjs from "dayjs";
import {
  exportToCSV,
  exportMultiSheetToExcel,
  type ColumnDefinition,
  type MultiSheetDefinition,
  type CellPrimitive,
} from "../../../utils/exportUtils";
import { formatUsd } from "../../../utils/currency";
import { getErrorMessage } from "../../../utils/error";
import { type ReportFinancialPoint } from "../types";

export const ReportsView: React.FC = () => {
  const { branding } = useBranding();
  const {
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
  } = useReportsData();

  // Estados locales temporales para retrasar la actualización de filtros
  const [tempFechaInicio, setTempFechaInicio] = React.useState<Date | null>(
    fechaInicio,
  );
  const [tempFechaFin, setTempFechaFin] = React.useState<Date | null>(fechaFin);
  const [exportingExcel, setExportingExcel] = React.useState(false);
  const [isPrinting, setIsPrinting] = React.useState(false);
  const printTimerRef = React.useRef<number | null>(null);
  const [prevFechas, setPrevFechas] = React.useState({
    inicio: fechaInicio,
    fin: fechaFin,
  });

  React.useEffect(() => {
    const onBeforePrint = () => setIsPrinting(true);
    const onAfterPrint = () => setIsPrinting(false);

    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      if (printTimerRef.current !== null) {
        window.clearTimeout(printTimerRef.current);
      }
    };
  }, []);

  if (fechaInicio !== prevFechas.inicio || fechaFin !== prevFechas.fin) {
    setPrevFechas({ inicio: fechaInicio, fin: fechaFin });
    setTempFechaInicio(fechaInicio);
    setTempFechaFin(fechaFin);
  }

  // Función para exportar a Excel consolidando múltiples reportes en pestañas estructuradas
  const handleExportExcel = async () => {
    if (
      financialsChartData.length === 0 &&
      categoriesChartData.length === 0 &&
      diagnosticsDemographics.length === 0
    )
      return;

    try {
      setExportingExcel(true);
      const sheets: MultiSheetDefinition[] = [];

      // Hoja 1: Resumen Ejecutivo
      const resumenData: CellPrimitive[][] = [
        [(branding.nombre_fundacion || "FUNDACIÓN ANICAN").toUpperCase(), ""],
        ["Reporte de Gestión - Resumen Ejecutivo", ""],
        ["Periodo:", getFormattedPeriod()],
        ["Fecha de Generación:", dayjs().format("DD/MM/YYYY hh:mm A")],
        ["", ""],
        ["Métrica", "Valor"],
        [
          "Donaciones Recibidas (Ingresos)",
          formatUsd(summary.totalIngresosUsd, { withCode: true }),
        ],
        [
          "Ayudas Entregadas (Inversión)",
          formatUsd(summary.totalEgresosUsd, { withCode: true }),
        ],
        [
          "Balance Neto",
          formatUsd(summary.balanceNetoUsd, { withCode: true }),
        ],
        ["Niños Beneficiados (Periodo)", summary.pacientesUnicosBeneficiados],
        [
          "Volumen de Ayudas Otorgadas",
          `${summary.ayudasTotalesEntregadas} unidades`,
        ],
        ["Total Pacientes Activos", pacientesTotales],
      ];
      sheets.push({
        name: "Resumen Ejecutivo",
        rows: resumenData,
        boldRowIndices: [0, 5],
      });

      // Hoja 2: Finanzas Históricas
      if (financialsChartData.length > 0) {
        const finData: CellPrimitive[][] = [
          ["Periodo", "Ingresos (USD)", "Egresos (USD)", "Balance Neto (USD)"],
          ...financialsChartData.map((item) => [
            item.periodo,
            item.ingresos,
            item.egresos,
            Number((item.ingresos - item.egresos).toFixed(2)),
          ]),
        ];
        sheets.push({ name: "Historial Financiero", rows: finData });
      }

      // Hoja 3: Distribución de Ayudas
      if (categoriesChartData.length > 0) {
        const totalCat = categoriesChartData.reduce(
          (sum, item) => sum + item.value,
          0,
        );
        const catData: CellPrimitive[][] = [
          ["Categoría de Ayuda", "Total Invertido (USD)", "Porcentaje (%)"],
          ...categoriesChartData.map((item) => {
            const porcentaje =
              totalCat > 0
                ? Number(((item.value / totalCat) * 100).toFixed(2))
                : 0;
            return [item.name, item.value, porcentaje];
          }),
        ];
        sheets.push({ name: "Distribución de Ayudas", rows: catData });
      }

      // Hoja 4: Demografía por Diagnóstico
      if (diagnosticsDemographics.length > 0) {
        const totalDiag = diagnosticsDemographics.reduce(
          (sum, d) => sum + d.cantidad,
          0,
        );
        const diagData: CellPrimitive[][] = [
          [
            "Diagnóstico Oncopediátrico",
            "Pacientes Activos (Niños)",
            "Porcentaje (%)",
          ],
          ...diagnosticsDemographics.map((item) => {
            const pct =
              totalDiag > 0
                ? Number(((item.cantidad / totalDiag) * 100).toFixed(2))
                : 0;
            return [item.label, item.cantidad, pct];
          }),
        ];
        sheets.push({ name: "Demografía - Diagnósticos", rows: diagData });
      }

      // Hoja 5: Demografía por Edad y Sexo
      if (ageDemographics.length > 0 || sexDemographics.length > 0) {
        const totalSex = sexDemographics.reduce(
          (sum, s) => sum + s.cantidad,
          0,
        );
        const sexoHeaderIdx = ageDemographics.length + 2;
        const demoEdadSexoData: CellPrimitive[][] = [
          ["RANGO DE EDAD", "CANTIDAD DE NIÑOS"],
          ...ageDemographics.map((item) => [item.label, item.cantidad]),
          ["", ""],
          ["DISTRIBUCIÓN POR SEXO", "CANTIDAD", "PORCENTAJE (%)"],
          ...sexDemographics.map((item) => {
            const pct =
              totalSex > 0
                ? Number(((item.cantidad / totalSex) * 100).toFixed(2))
                : 0;
            return [item.label, item.cantidad, pct];
          }),
        ];
        sheets.push({
          name: "Demografía - Edad y Sexo",
          rows: demoEdadSexoData,
          boldRowIndices: [0, sexoHeaderIdx],
        });
      }

      await exportMultiSheetToExcel(
        sheets,
        `reporte_gestion_anican_${dayjs().format("YYYY-MM-DD")}`,
      );
      notifications.show({
        title: "Reporte exportado",
        message: "El archivo Excel consolidado se descargó correctamente.",
        color: "teal",
      });
    } catch (err) {
      console.error("Error al exportar reporte a Excel:", err);
      notifications.show({
        title: "Error al exportar",
        message: getErrorMessage(err, "No se pudo generar el reporte en Excel."),
        color: "red",
      });
    } finally {
      setExportingExcel(false);
    }
  };

  // Función para exportar los datos financieros a CSV reutilizando exportToCSV centralizado
  const handleExportFinancialsCSV = () => {
    if (financialsChartData.length === 0) return;

    const columns: ColumnDefinition<ReportFinancialPoint>[] = [
      { header: "Periodo", accessor: (item) => item.periodo },
      { header: "Ingresos Recibidos (USD)", accessor: (item) => item.ingresos },
      { header: "Egresos Entregados (USD)", accessor: (item) => item.egresos },
      {
        header: "Balance Neto (USD)",
        accessor: (item) => Number((item.ingresos - item.egresos).toFixed(2)),
      },
    ];

    exportToCSV(
      financialsChartData,
      columns,
      `reporte_financiero_${dayjs().format("YYYY-MM-DD")}`,
    );
  };

  // Reajustar contenedores al ancho de hoja horizontal antes de imprimir para que Recharts redibuje sin recortes
  const handlePrint = () => {
    setIsPrinting(true);
    if (printTimerRef.current !== null) {
      window.clearTimeout(printTimerRef.current);
    }
    requestAnimationFrame(() => {
      printTimerRef.current = window.setTimeout(() => {
        printTimerRef.current = null;
        window.print();
      }, 120);
    });
  };

  const getFormattedPeriod = () => {
    if (fechaInicio && fechaFin) {
      return `del ${dayjs(fechaInicio).format("DD/MM/YYYY")} al ${dayjs(fechaFin).format("DD/MM/YYYY")}`;
    }
    if (fechaInicio) {
      return `desde ${dayjs(fechaInicio).format("DD/MM/YYYY")}`;
    }
    if (fechaFin) {
      return `hasta ${dayjs(fechaFin).format("DD/MM/YYYY")}`;
    }
    return "Histórico Completo";
  };

  if (loading) {
    return (
      <Center style={{ height: "70vh" }}>
        <Stack align="center" gap="md">
          <Loader color="orange" size="xl" type="bars" />
          <Text size="sm" c="dimmed">
            Consolidando estadísticas e históricos…
          </Text>
        </Stack>
      </Center>
    );
  }

  // Lógica para color y tendencia del balance neto
  const trendBalance =
    summary.balanceNetoUsd >= 0
      ? {
          type: "up" as const,
          label: "Balance positivo",
        }
      : {
          type: "down" as const,
          label: "Balance deficitario",
        };

  return (
    <Stack
      gap="xl"
      className={`anican-fade-in printable-report${isPrinting ? " is-printing" : ""}`}
    >
      {/* -------------------------------------------------------------
          MEMBRETE DE IMPRESIÓN (Invisible en pantalla, visible en PDF)
          ------------------------------------------------------------- */}
      <Box className="print-header" style={{ display: "none" }} mb="xl">
        <Group
          justify="space-between"
          align="flex-start"
          style={{
            borderBottom: "2px solid var(--anican-azul-oscuro)",
            paddingBottom: 15,
          }}
        >
          <Group gap="md" align="center">
            {branding.logo_url && (
              <img
                src={branding.logo_url}
                alt={branding.nombre_fundacion}
                width={54}
                height={54}
                loading="lazy"
                style={{ height: 54, width: "auto", objectFit: "contain" }}
              />
            )}
            <div>
              <Text
                component="p"
                style={{
                  color: "var(--anican-azul-oscuro)",
                  fontSize: 22,
                  fontWeight: 800,
                  margin: 0,
                  lineHeight: 1.2,
                }}
              >
                {branding.nombre_fundacion || "FUNDACIÓN ANICAN"}
              </Text>
              <Text
                size="sm"
                fw={600}
                style={{ color: "var(--anican-naranja-hover)" }}
              >
                Ayuda a Niños con Cáncer
              </Text>
              <Text size="xs" c="dimmed">
                R.I.F: {branding.rif || "J-00000000-0"}{" "}
                {branding.direccion ? `| ${branding.direccion}` : ""}{" "}
                {branding.correo ? `| ${branding.correo}` : ""}
              </Text>
            </div>
          </Group>
          <div style={{ textAlign: "right" }}>
            <Text
              component="p"
              fw={700}
              style={{
                color: "var(--anican-azul-oscuro)",
                fontSize: 16,
                margin: 0,
                lineHeight: 1.3,
              }}
            >
              Reporte Analítico e Histórico de Gestión
            </Text>
            <Text size="xs" fw={500}>
              Periodo: {getFormattedPeriod()}
            </Text>
            <Text size="xs" c="dimmed">
              Generado el: {dayjs().format("DD/MM/YYYY hh:mm A")}
            </Text>
          </div>
        </Group>
      </Box>

      {/* -------------------------------------------------------------
          CABECERA DE PANTALLA (Oculta al imprimir)
          ------------------------------------------------------------- */}
      <Group justify="space-between" align="center" wrap="wrap" gap="md" className="no-print">
        <PageTitle
          title="Reportes de Gestión"
          description="Consolidación de métricas de la fundación para patrocinadores y auditoría interna"
        />

        {/* Acciones principales */}
        <Group gap="sm" wrap="wrap">
          <Button
            variant="outline"
            color="orange"
            leftSection={<IconPrinter size={18} />}
            onClick={handlePrint}
            radius="md"
          >
            Imprimir Reporte (PDF)
          </Button>

          <Button
            variant="filled"
            color="teal"
            leftSection={<IconFileSpreadsheet size={18} />}
            onClick={handleExportExcel}
            loading={exportingExcel}
            radius="md"
            disabled={
              financialsChartData.length === 0 &&
              categoriesChartData.length === 0
            }
          >
            Exportar a Excel (XLSX)
          </Button>

          <Button
            variant="light"
            color="blue"
            leftSection={<IconFileSpreadsheet size={18} />}
            onClick={handleExportFinancialsCSV}
            radius="md"
            disabled={financialsChartData.length === 0}
          >
            Exportar Finanzas (CSV)
          </Button>
        </Group>
      </Group>

      {/* -------------------------------------------------------------
          CONTROLES DE FILTRO (Ocultos al imprimir, compactados y con botón Aplicar)
          ------------------------------------------------------------- */}
      <Card
        withBorder
        radius="md"
        p="md"
        className="no-print"
        shadow="xs"
        style={{ maxWidth: 680 }}
      >
        <Group gap="md" align="flex-end" wrap="wrap">
          <DatePickerInput
            leftSection={<IconCalendar size={18} stroke={1.5} />}
            label="Fecha Inicio"
            placeholder="Seleccione fecha"
            value={tempFechaInicio}
            onChange={(val: string | Date | null) =>
              setTempFechaInicio(val ? new Date(val) : null)
            }
            clearable
            maxDate={tempFechaFin || undefined}
            styles={{ root: { flexGrow: 1 } }}
          />

          <DatePickerInput
            leftSection={<IconCalendar size={18} stroke={1.5} />}
            label="Fecha Fin"
            placeholder="Seleccione fecha"
            value={tempFechaFin}
            onChange={(val: string | Date | null) =>
              setTempFechaFin(val ? new Date(val) : null)
            }
            clearable
            minDate={tempFechaInicio || undefined}
            maxDate={new Date()}
            styles={{ root: { flexGrow: 1 } }}
          />

          <Button
            color="orange"
            onClick={() => {
              setFechaInicio(tempFechaInicio);
              setFechaFin(tempFechaFin);
            }}
            radius="md"
          >
            Aplicar
          </Button>

          {(fechaInicio || fechaFin || tempFechaInicio || tempFechaFin) && (
            <Button
              variant="subtle"
              color="red"
              onClick={() => {
                setTempFechaInicio(null);
                setTempFechaFin(null);
                setFechaInicio(null);
                setFechaFin(null);
              }}
              radius="md"
            >
              Limpiar
            </Button>
          )}
        </Group>
      </Card>

      {/* -------------------------------------------------------------
          RESUMEN EJECUTIVO (KPIs - Reestructurado simétricamente)
          ------------------------------------------------------------- */}
      <Stack gap="xs">
        <Title order={2} c="var(--anican-azul-oscuro)" size={20}>
          Resumen Ejecutivo
        </Title>
        <Text size="xs" c="dimmed" mb="sm" className="no-print">
          Métricas clave correspondientes al periodo seleccionado
        </Text>

        <Stack gap="md">
          {/* Fila 1: KPIs Financieros principales (3 columnas holgadas) */}
          <Grid className="print-cols-3">
            <Grid.Col span={{ base: 12, sm: 6, md: 4 }}>
              <StatCard
                title="Donaciones Recibidas"
                value={formatUsd(summary.totalIngresosUsd)}
                icon={<IconHeartHandshake size={48} />}
                color="teal"
              />
            </Grid.Col>

            <Grid.Col span={{ base: 12, sm: 6, md: 4 }}>
              <StatCard
                title="Ayudas Entregadas (Inversión)"
                value={formatUsd(summary.totalEgresosUsd)}
                icon={<IconCash size={48} />}
                color="orange"
              />
            </Grid.Col>

            <Grid.Col span={{ base: 12, md: 4 }}>
              <StatCard
                title="Balance Neto"
                value={formatUsd(summary.balanceNetoUsd)}
                icon={
                  summary.balanceNetoUsd >= 0 ? (
                    <IconTrendingUp size={48} />
                  ) : (
                    <IconTrendingDown size={48} />
                  )
                }
                color={summary.balanceNetoUsd >= 0 ? "blue" : "red"}
                trend={trendBalance}
              />
            </Grid.Col>
          </Grid>

          {/* Fila 2: KPIs Operativos de Impacto (2 columnas grandes y simétricas) */}
          <Grid>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <StatCard
                title="Niños Beneficiados"
                value={summary.pacientesUnicosBeneficiados}
                icon={<IconUsers size={48} />}
                color="blue"
              />
            </Grid.Col>

            <Grid.Col span={{ base: 12, sm: 6 }}>
              <StatCard
                title="Volumen Ayudas Otorgadas"
                value={`${summary.ayudasTotalesEntregadas} unidades`}
                icon={<IconClipboardList size={48} />}
                color="teal"
              />
            </Grid.Col>
          </Grid>
        </Stack>
      </Stack>

      <Divider my="sm" />

      {/* -------------------------------------------------------------
          FINANZAS HISTÓRICAS
          ------------------------------------------------------------- */}
      <Stack gap="xs">
        <Title order={2} c="var(--anican-azul-oscuro)" size={20}>
          Histórico de Finanzas
        </Title>
        <FinancialsChart
          monthlyByCategory={financialsByCategoryData}
        />
      </Stack>

      <Divider my="sm" />

      {/* -------------------------------------------------------------
          DISTRIBUCIÓN DE AYUDAS
          ------------------------------------------------------------- */}
      <Stack gap="xs" className="print-page-break">
        <Title order={2} c="var(--anican-azul-oscuro)" size={20}>
          Desglose y Distribución de Ayudas
        </Title>
        <DistributionChart
          categoriesData={categoriesChartData}
          topAidsData={topAidsChartData}
        />
      </Stack>

      <Divider my="sm" />

      {/* -------------------------------------------------------------
          DEMOGRAFÍA DE PACIENTES
          ------------------------------------------------------------- */}
      <Stack gap="xs">
        <Group justify="space-between" align="baseline">
          <Title order={2} c="var(--anican-azul-oscuro)" size={20}>
            Demografía de Pacientes Activos
          </Title>
          <Text size="xs" fw={600} c="dimmed">
            Población Activa Total: {pacientesTotales} niños
          </Text>
        </Group>
        <DemographicsChart
          diagnosticsData={diagnosticsDemographics}
          sexData={sexDemographics}
          ageData={ageDemographics}
        />
      </Stack>
    </Stack>
  );
};
export default ReportsView;
