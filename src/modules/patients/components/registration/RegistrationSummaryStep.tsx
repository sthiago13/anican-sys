import React from "react";
import { Alert, Card, Divider, Grid, Group, Stack, Text, Title } from "@mantine/core";
import { IconAlertCircle, IconCheck } from "@tabler/icons-react";
import { type Diagnostico } from "../../types";

interface RegistrationSummaryStepProps {
  submitError: string | null;
  cedula: string;
  repNombres: string;
  telefono1: string;
  telefono2: string;
  residencia: string;
  pacNombres: string;
  pacApellidos: string;
  fechaNacimiento: Date | null;
  diagnostico: string;
  diagnosticos: Diagnostico[];
  sexo: string | null;
  estado: string | null;
}

function SummaryRow({
  label,
  value,
  labelMinWidth,
}: {
  label: string;
  value: string;
  labelMinWidth: number;
}) {
  return (
    <Group gap="xs">
      <Text size="sm" fw={600} c="dimmed" style={{ minWidth: labelMinWidth }}>
        {label}
      </Text>
      <Text size="sm">{value}</Text>
    </Group>
  );
}

export const RegistrationSummaryStep: React.FC<
  RegistrationSummaryStepProps
> = ({
  submitError,
  cedula,
  repNombres,
  telefono1,
  telefono2,
  residencia,
  pacNombres,
  pacApellidos,
  fechaNacimiento,
  diagnostico,
  diagnosticos,
  sexo,
  estado,
}) => {
  const diagnosticoNombre =
    diagnosticos.find((d) => d.id === diagnostico)?.nombre || "—";

  return (
    <Stack gap="md" mt="xl">
      <Alert
        icon={<IconCheck size={16} />}
        color="teal"
        variant="light"
        title="Resumen del Registro"
      >
        Verifica que los datos sean correctos antes de confirmar el registro.
      </Alert>

      {submitError && (
        <Alert
          icon={<IconAlertCircle size={16} />}
          color="red"
          variant="light"
          title="Error de Registro"
        >
          {submitError}
        </Alert>
      )}

      <Grid>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Card withBorder radius="md" p="md" shadow="xs">
            <Title order={5} c="var(--anican-azul-oscuro)" mb="sm">
              Representante
            </Title>
            <Divider mb="sm" />
            <Stack gap={6}>
              <SummaryRow label="Cédula:" value={cedula} labelMinWidth={80} />
              <SummaryRow
                label="Nombres:"
                value={repNombres}
                labelMinWidth={80}
              />
              {telefono1 && (
                <SummaryRow
                  label="Teléfono 1:"
                  value={telefono1}
                  labelMinWidth={80}
                />
              )}
              {telefono2 && (
                <SummaryRow
                  label="Teléfono 2:"
                  value={telefono2}
                  labelMinWidth={80}
                />
              )}
              {residencia && (
                <SummaryRow
                  label="Residencia:"
                  value={residencia}
                  labelMinWidth={80}
                />
              )}
            </Stack>
          </Card>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 6 }}>
          <Card withBorder radius="md" p="md" shadow="xs">
            <Title order={5} c="var(--anican-azul-oscuro)" mb="sm">
              Paciente
            </Title>
            <Divider mb="sm" />
            <Stack gap={6}>
              <SummaryRow
                label="Nombres:"
                value={`${pacNombres} ${pacApellidos}`}
                labelMinWidth={100}
              />
              <SummaryRow
                label="Fecha Nac.:"
                value={fechaNacimiento?.toLocaleDateString("es-VE") || "—"}
                labelMinWidth={100}
              />
              {diagnostico && (
                <SummaryRow
                  label="Diagnóstico:"
                  value={diagnosticoNombre}
                  labelMinWidth={100}
                />
              )}
              <SummaryRow
                label="Sexo:"
                value={sexo || "—"}
                labelMinWidth={100}
              />
              <SummaryRow
                label="Estado:"
                value={estado || "Activo"}
                labelMinWidth={100}
              />
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>
    </Stack>
  );
};
