import React, { useState, useMemo } from "react";
import {
  Card,
  Title,
  Text,
  Group,
  Stack,
} from "@mantine/core";
import { AreaChart } from "@mantine/charts";
import { IconFilter, IconTrendingUp } from "@tabler/icons-react";
import { FilterBar } from "../../../components/UI/FilterSystem/FilterBar";
import { type FilterConfig } from "../../../components/UI/FilterSystem/types";
import { type ReportMonthlyCategoryPoint } from "../types";
import dayjs from "dayjs";

interface FinancialsChartProps {
  monthlyByCategory: ReportMonthlyCategoryPoint[];
}

const initialFilters = {
  category: "Todas",
  viewMode: "ambos",
};

export const FinancialsChart: React.FC<FinancialsChartProps> = ({
  monthlyByCategory,
}) => {
  const [filters, setFilters] = useState(initialFilters);

  // Obtener lista única de categorías disponibles
  const categoryOptions = useMemo(() => {
    const categorySet = new Set<string>();
    monthlyByCategory.forEach((item) => {
      if (item.categoria) {
        categorySet.add(item.categoria);
      }
    });
    return [
      { value: "Todas", label: "Todas las categorías" },
      ...Array.from(categorySet)
        .sort()
        .map((c) => ({ value: c, label: c })),
    ];
  }, [monthlyByCategory]);

  const filterConfigs: FilterConfig[] = useMemo(
    () => [
      {
        key: "category",
        label: "Categoría",
        type: "select",
        icon: <IconFilter size={16} />,
        options: categoryOptions,
      },
      {
        key: "viewMode",
        label: "Movimiento",
        type: "select",
        icon: <IconTrendingUp size={16} />,
        options: [
          { value: "ambos", label: "Ambos" },
          { value: "ingresos", label: "Solo Ingresos" },
          { value: "egresos", label: "Solo Egresos" },
        ],
      },
    ],
    [categoryOptions]
  );

  // Filtrar y agrupar mensualmente los datos
  const chartData = useMemo(() => {
    const dataMap: Record<string, { ingresos: number; egresos: number }> = {};

    monthlyByCategory.forEach((item) => {
      if (
        filters.category !== "Todas" &&
        item.categoria !== filters.category
      ) {
        return;
      }
      if (!dataMap[item.mes]) {
        dataMap[item.mes] = { ingresos: 0, egresos: 0 };
      }
      dataMap[item.mes].ingresos += item.ingresos;
      dataMap[item.mes].egresos += item.egresos;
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
  }, [monthlyByCategory, filters.category]);

  const hasData = chartData.length > 0;

  // Determinar series a mostrar según el enfoque
  const seriesToDisplay = useMemo(() => {
    if (filters.viewMode === "egresos") {
      return [
        { name: "egresos", color: "orange.6", label: "Ayudas Entregadas" },
      ];
    }
    if (filters.viewMode === "ingresos") {
      return [
        { name: "ingresos", color: "teal.6", label: "Ingresos Recibidos" },
      ];
    }
    return [
      { name: "ingresos", color: "teal.6", label: "Ingresos Recibidos" },
      { name: "egresos", color: "orange.6", label: "Ayudas Entregadas" },
    ];
  }, [filters.viewMode]);

  // Calcular el máximo valor dinámico para ajustar la escala Y en enfoque de egresos o categorías
  const maxYValue = useMemo(() => {
    if (chartData.length === 0) return 100;
    let max = 0;
    chartData.forEach((point) => {
      if (filters.viewMode === "egresos") {
        if (point.egresos > max) max = point.egresos;
      } else if (filters.viewMode === "ingresos") {
        if (point.ingresos > max) max = point.ingresos;
      } else {
        if (point.ingresos > max) max = point.ingresos;
        if (point.egresos > max) max = point.egresos;
      }
    });
    return max > 0 ? Math.ceil(max * 1.15) : 100;
  }, [chartData, filters.viewMode]);

  const hasCustomFilter =
    filters.category !== "Todas" || filters.viewMode !== "ambos";
  const viewModeLabel =
    filters.viewMode === "ingresos"
      ? "Solo Ingresos"
      : filters.viewMode === "egresos"
        ? "Solo Egresos"
        : "Ambos";
  const manyPeriods = chartData.length > 12;

  return (
    <Card
      withBorder
      radius="md"
      p="lg"
      shadow="xs"
      style={{
        backgroundColor: "var(--anican-bg-card)",
        borderColor: "var(--anican-border)",
        transition: "box-shadow 0.2s ease, border-color 0.2s ease",
      }}
    >
      <Stack gap="md" mb="lg">
        <div className="anican-toolbar-row">
          <div style={{ flexShrink: 0 }}>
            <Group gap="xs">
              <IconTrendingUp
                size={22}
                style={{ color: "var(--anican-naranja)" }}
              />
              <Title
                order={3}
                style={{
                  color: "var(--anican-azul-oscuro)",
                  fontSize: 18,
                  fontWeight: 700,
                }}
              >
                Balance Financiero Histórico
              </Title>
            </Group>
            <Text size="xs" c="dimmed">
              Evolución de donaciones recibidas vs. entregadas en USD
            </Text>
            {hasCustomFilter && (
              <Text size="xs" c="dimmed" fw={500} className="print-only" mt={2}>
                Filtro aplicado: {filters.category} · {viewModeLabel}
              </Text>
            )}
          </div>

          <div className="no-print">
            <FilterBar
              configs={filterConfigs}
              values={filters}
              initialValues={initialFilters}
              onChange={(newValues) =>
                setFilters(newValues as typeof initialFilters)
              }
            />
          </div>
        </div>
      </Stack>

      {hasData ? (
        <AreaChart
          h={manyPeriods ? 360 : 340}
          data={chartData}
          dataKey="periodo"
          yAxisProps={{
            width: 96,
            domain: [0, maxYValue],
          }}
          xAxisProps={{
            interval: chartData.length > 24 ? "preserveStartEnd" : 0,
            padding: { left: 10, right: 18 },
            ...(manyPeriods
              ? {
                  angle: -30,
                  textAnchor: "end",
                  height: 52,
                  tick: { fontSize: 11, fill: "currentColor" },
                }
              : {}),
          }}
          areaChartProps={{
            margin: {
              top: 10,
              right: 24,
              left: 0,
              bottom: manyPeriods ? 12 : 4,
            },
          }}
          series={seriesToDisplay}
          curveType="monotone"
          gridAxis="xy"
          withLegend
          valueFormatter={(value) =>
            `$\u00A0${value.toLocaleString("es-ES", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`
          }
          tooltipAnimationDuration={100}
          strokeWidth={2.5}
          dotProps={{ r: 4, strokeWidth: 2 }}
          activeDotProps={{ r: 6, strokeWidth: 2 }}
        />
      ) : (
        <Group justify="center" align="center" style={{ height: 320 }}>
          <Text c="dimmed" size="sm">
            No hay datos financieros registrados en el filtro o rango
            seleccionado.
          </Text>
        </Group>
      )}
    </Card>
  );
};
