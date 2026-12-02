import { Card, Grid, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import {
  IconCash,
  IconCirclePlus,
  IconGift,
  IconHeartHandshake,
  IconUserHeart,
} from "@tabler/icons-react";
import { Button } from "../../../components/UI/Button";
import { StatCard } from "../../../components/UI/StatCard";
import { type PeriodoDonationStats } from "../utils/donationsUtils";

interface DonationsStatsSectionProps {
  periodoStats: PeriodoDonationStats;
  onChangePeriodo: (periodo: PeriodoDonationStats) => void;
  totalEntregadoMonetario: number;
  totalRecibidoMonetario: number;
  totalEntregadasCount: number;
  canManageDonations: boolean;
  onOpenRecibida: () => void;
  onOpenEntregada: () => void;
}

export function DonationsStatsSection({
  periodoStats,
  onChangePeriodo,
  totalEntregadoMonetario,
  totalRecibidoMonetario,
  totalEntregadasCount,
  canManageDonations,
  onOpenRecibida,
  onOpenEntregada,
}: DonationsStatsSectionProps) {
  return (
    <Stack gap="xs">
      <Group justify="space-between" align="center">
        <Text fw={700} size="md" c="var(--anican-azul-oscuro)">
          Resumen Financiero e Insumos
        </Text>
        <SegmentedControl
          value={periodoStats}
          onChange={(val) => onChangePeriodo(val as PeriodoDonationStats)}
          data={[
            { label: "Día", value: "dia" },
            { label: "Semana", value: "semana" },
            { label: "Mes", value: "mes" },
            { label: "Año", value: "ano" },
            { label: "Histórico", value: "historico" },
          ]}
          color="orange"
          size="sm"
          radius="md"
        />
      </Group>

      <Grid align="stretch">
        <Grid.Col span={{ base: 12, sm: 6, md: canManageDonations ? 3 : 4 }}>
          <StatCard
            title="Total Financiado / Entregado"
            value={`$ ${totalEntregadoMonetario.toLocaleString("es-ES", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`}
            icon={<IconCash size={40} />}
            color="green"
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 6, md: canManageDonations ? 3 : 4 }}>
          <StatCard
            title="Total Donado / Recibido"
            value={`$ ${totalRecibidoMonetario.toLocaleString("es-ES", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`}
            icon={<IconHeartHandshake size={40} />}
            color="blue"
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 6, md: canManageDonations ? 3 : 4 }}>
          <StatCard
            title="Ayudas Entregadas"
            value={`${totalEntregadasCount} egresos`}
            icon={<IconUserHeart size={40} />}
            color="orange"
          />
        </Grid.Col>
        {canManageDonations && (
          <Grid.Col span={{ base: 12, sm: 6, md: 3 }}>
            <Card
              withBorder
              radius="md"
              p="sm"
              shadow="xs"
              style={{
                backgroundColor: "var(--anican-bg-card)",
                borderColor: "var(--anican-border)",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: "8px",
              }}
            >
              <Text
                size="xs"
                fw={700}
                c="dimmed"
                tt="uppercase"
                style={{ letterSpacing: 0.5 }}
              >
                Acciones Rápidas
              </Text>
              <Button
                size="md"
                color="teal"
                variant="filled"
                leftSection={<IconCirclePlus size={20} />}
                onClick={onOpenRecibida}
                styles={{
                  root: {
                    height: "auto",
                    paddingTop: "6px",
                    paddingBottom: "6px",
                    boxShadow: "0 2px 6px rgba(12, 133, 153, 0.25)",
                  },
                }}
              >
                <Stack gap={0} align="flex-start">
                  <Text fw={700} size="xs" lh={1.2}>
                    Registrar Ingreso
                  </Text>
                  <Text
                    size="10px"
                    c="white"
                    style={{ opacity: 0.85 }}
                    lh={1.2}
                  >
                    Entrada de donación o insumo
                  </Text>
                </Stack>
              </Button>
              <Button
                size="md"
                color="orange"
                variant="filled"
                leftSection={<IconGift size={20} />}
                onClick={onOpenEntregada}
                styles={{
                  root: {
                    height: "auto",
                    paddingTop: "6px",
                    paddingBottom: "6px",
                    boxShadow: "0 2px 6px rgba(232, 115, 25, 0.25)",
                  },
                }}
              >
                <Stack gap={0} align="flex-start">
                  <Text fw={700} size="xs" lh={1.2}>
                    Registrar Entrega
                  </Text>
                  <Text
                    size="10px"
                    c="white"
                    style={{ opacity: 0.85 }}
                    lh={1.2}
                  >
                    Salida de ayuda a paciente
                  </Text>
                </Stack>
              </Button>
            </Card>
          </Grid.Col>
        )}
      </Grid>
    </Stack>
  );
}
