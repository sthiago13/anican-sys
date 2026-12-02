import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Stack, Title, Text, Grid, Divider, Card, Group, Center, Loader, SegmentedControl } from "@mantine/core";
import { IconActivity, IconHeartHandshake, IconCash, IconPresentationAnalytics, IconUserPlus } from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";
import { StatCard } from "../../../components/UI/StatCard";
import { PacienteTable } from "../../patients/components/PatientTable";
import { Button } from "../../../components/UI/Button";
import { usePatients } from "../../patients/hooks/usePatients";
import { supabase } from "../../../config/supabase";

type DashboardPeriodo = "diario" | "semanal" | "mensual" | "anual";

interface DashboardMetricsRpc {
  total_pacientes_activos: number;
  pacientes_activos_actual: number;
  pacientes_activos_anterior: number;
  recibidas_actual: number;
  recibidas_anterior: number;
  entregadas_actual: number;
  entregadas_anterior: number;
}

const getPeriodLabel = (p: DashboardPeriodo): string => {
  switch (p) {
    case "diario":
      return "vs. día anterior";
    case "semanal":
      return "vs. semana anterior";
    case "mensual":
      return "vs. mes anterior";
    case "anual":
      return "vs. año anterior";
  }
};

const isDashboardPeriodo = (value: string): value is DashboardPeriodo =>
  value === "diario" || value === "semanal" || value === "mensual" || value === "anual";

const buildTrend = (actual: number, anterior: number, label: string) => {
  if (actual === 0 && anterior === 0) {
    return undefined;
  }

  if (anterior === 0) {
    return {
      value: 100,
      type: "up" as const,
      label: `${label} (inicial)`,
    };
  }

  const diferencia = actual - anterior;
  const porcentaje = Math.round((Math.abs(diferencia) / anterior) * 100);

  return {
    value: porcentaje,
    type: diferencia >= 0 ? ("up" as const) : ("down" as const),
    label,
  };
};

export function DashboardView() {
  const navigate = useNavigate();
  const [periodo, setPeriodo] = useState<DashboardPeriodo>("mensual");

  const { pacientes, diagnosticos, loading: loadingPatients, handleUpdateStatus, handleUpdatePaciente } = usePatients({
    page: 1,
    pageSize: 5,
    searchQuery: "",
    filters: {
      estado: "Todos",
      sexo: "Todos",
      diagnostico: "Todos",
      nacimiento: {
        year: "Todos",
        month: "Todos",
        day: "Todos",
      },
    },
  });

  const { data: metrics, isLoading: loadingMetrics } = useQuery<DashboardMetricsRpc>({
    queryKey: ["dashboard_metrics", periodo],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_dashboard_metrics", {
        p_periodo: periodo,
      });

      if (error) throw error;

      const raw = (data ?? {}) as Partial<DashboardMetricsRpc>;
      return {
        total_pacientes_activos: Number(raw.total_pacientes_activos) || 0,
        pacientes_activos_actual: Number(raw.pacientes_activos_actual) || 0,
        pacientes_activos_anterior: Number(raw.pacientes_activos_anterior) || 0,
        recibidas_actual: Number(raw.recibidas_actual) || 0,
        recibidas_anterior: Number(raw.recibidas_anterior) || 0,
        entregadas_actual: Number(raw.entregadas_actual) || 0,
        entregadas_anterior: Number(raw.entregadas_anterior) || 0,
      };
    },
  });

  const labelPeriodo = getPeriodLabel(periodo);

  const totalPacientesActivos = metrics?.total_pacientes_activos ?? 0;
  const trendActivos = buildTrend(
    metrics?.pacientes_activos_actual ?? 0,
    metrics?.pacientes_activos_anterior ?? 0,
    labelPeriodo
  );
  const totalRecibidas = metrics?.recibidas_actual ?? 0;
  const trendRecibidas = buildTrend(
    metrics?.recibidas_actual ?? 0,
    metrics?.recibidas_anterior ?? 0,
    labelPeriodo
  );
  const totalEntregadas = metrics?.entregadas_actual ?? 0;
  const trendEntregadas = buildTrend(
    metrics?.entregadas_actual ?? 0,
    metrics?.entregadas_anterior ?? 0,
    labelPeriodo
  );

  if (loadingPatients || loadingMetrics) {
    return (
      <Center style={{ height: "70vh" }}>
        <Stack align="center" gap="md">
          <Loader color="orange" size="xl" type="bars" />
          <Text size="sm" c="dimmed">
            Cargando información...
          </Text>
        </Stack>
      </Center>
    );
  }

  return (
    <Stack gap="xl" className="anican-fade-in">
      <Group justify="space-between" align="center">
        <div>
          <Title
            order={1}
            style={{
              letterSpacing: -1,
              color: "var(--anican-azul-oscuro)",
            }}
          >
            Panel de Control
          </Title>
          <Text c="dimmed">Resumen general del sistema</Text>
        </div>
        <SegmentedControl
          value={periodo}
          onChange={(value) => {
            if (isDashboardPeriodo(value)) {
              setPeriodo(value);
            }
          }}
          data={[
            { label: "Diario", value: "diario" },
            { label: "Semanal", value: "semanal" },
            { label: "Mensual", value: "mensual" },
            { label: "Anual", value: "anual" },
          ]}
          color="orange"
          radius="md"
        />
      </Group>

      <Grid>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <StatCard
            title="Niños Activos"
            value={totalPacientesActivos}
            icon={<IconActivity size={48} />}
            color="teal"
            trend={trendActivos}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <StatCard
            title="Donaciones Recibidas"
            value={`$ ${totalRecibidas.toLocaleString("es-ES", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`}
            icon={<IconHeartHandshake size={48} />}
            color="blue"
            trend={trendRecibidas}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <StatCard
            title="Donaciones Entregadas"
            value={`$ ${totalEntregadas.toLocaleString("es-ES", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`}
            icon={<IconCash size={48} />}
            color="green"
            trend={trendEntregadas}
          />
        </Grid.Col>
      </Grid>

      <Divider />

      <Grid>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card
            withBorder
            radius="md"
            p="md"
            shadow="xs"
            className="anican-card-hover"
            style={{
              backgroundColor: "var(--anican-bg-card)",
              borderColor: "var(--anican-border)",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <Group gap="md" align="flex-start" wrap="nowrap" mb="md">
              <Center style={{ color: "var(--anican-naranja)", flexShrink: 0 }}>
                <IconUserPlus size={32} stroke={1.5} />
              </Center>
              <div>
                <Text fw={600} size="sm" c="var(--anican-azul-oscuro)">
                  Nuevo Registro
                </Text>
                <Text size="xs" c="dimmed" style={{ lineHeight: 1.3 }}>
                  Registra un nuevo paciente pediátrico y su representante legal en el sistema.
                </Text>
              </div>
            </Group>
            <Button
              color="orange"
              fullWidth
              radius="md"
              onClick={() => navigate("/registro")}
            >
              Ir a Registro
            </Button>
          </Card>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card
            withBorder
            radius="md"
            p="md"
            shadow="xs"
            className="anican-card-hover"
            style={{
              backgroundColor: "var(--anican-bg-card)",
              borderColor: "var(--anican-border)",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <Group gap="md" align="flex-start" wrap="nowrap" mb="md">
              <Center style={{ color: "var(--anican-naranja)", flexShrink: 0 }}>
                <IconHeartHandshake size={32} stroke={1.5} />
              </Center>
              <div>
                <Text fw={600} size="sm" c="var(--anican-azul-oscuro)">
                  Donaciones
                </Text>
                <Text size="xs" c="dimmed" style={{ lineHeight: 1.3 }}>
                  Administra las donaciones recibidas y entregadas para los niños atendidos.
                </Text>
              </div>
            </Group>
            <Button
              color="orange"
              fullWidth
              radius="md"
              onClick={() => navigate("/donaciones")}
            >
              Ir a Donaciones
            </Button>
          </Card>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card
            withBorder
            radius="md"
            p="md"
            shadow="xs"
            className="anican-card-hover"
            style={{
              backgroundColor: "var(--anican-bg-card)",
              borderColor: "var(--anican-border)",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <Group gap="md" align="flex-start" wrap="nowrap" mb="md">
              <Center style={{ color: "var(--anican-naranja)", flexShrink: 0 }}>
                <IconPresentationAnalytics size={32} stroke={1.5} />
              </Center>
              <div>
                <Text fw={600} size="sm" c="var(--anican-azul-oscuro)">
                  Reportes de Gestión
                </Text>
                <Text size="xs" c="dimmed" style={{ lineHeight: 1.3 }}>
                  Visualiza estadísticas avanzadas, finanzas e históricos para patrocinadores.
                </Text>
              </div>
            </Group>
            <Button
              color="orange"
              fullWidth
              radius="md"
              onClick={() => navigate("/reportes")}
            >
              Ver Reportes
            </Button>
          </Card>
        </Grid.Col>
      </Grid>


      <Card withBorder radius="md" p="lg" shadow="xs">
        <Group justify="space-between" mb="md">
          <div>
            <Title order={3} c="var(--anican-azul-oscuro)">
              Pacientes Recientes
            </Title>
            <Text size="sm" c="dimmed">
              Últimos pacientes registrados en el sistema
            </Text>
          </div>
          <Button onClick={() => navigate("/pacientes")}>
            Ver Todos los Pacientes
          </Button>
        </Group>
        <PacienteTable
          pacientes={pacientes.slice(0, 5)}
          diagnosticos={diagnosticos}
          onUpdateStatus={handleUpdateStatus}
          onUpdatePaciente={handleUpdatePaciente}
        />
      </Card>
    </Stack>
  );
}
