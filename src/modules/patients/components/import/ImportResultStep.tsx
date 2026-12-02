import React from "react";
import {
  Badge,
  Card,
  Divider,
  Group,
  Stack,
  Text,
  ThemeIcon,
} from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { Button } from "../../../../components/UI/Button";
import { type ImportSummary } from "../../utils/importParser";

interface ImportResultStepProps {
  summary: ImportSummary;
  onClose: () => void;
}

export const ImportResultStep: React.FC<ImportResultStepProps> = ({
  summary,
  onClose,
}) => (
  <Stack gap="md" py="xs" align="center" style={{ textAlign: "center" }}>
    <ThemeIcon color="green" size="xl" radius="xl" variant="filled">
      <IconCheck size={30} />
    </ThemeIcon>
    <div>
      <Text fw={700} size="lg" c="var(--anican-azul-oscuro)">
        ¡Importación Procesada con Éxito!
      </Text>
      <Text size="sm" c="dimmed" mt={4}>
        Los registros válidos del archivo Excel han sido sincronizados con el
        ERP.
      </Text>
    </div>

    <Card
      withBorder
      style={{ width: "100%", maxWidth: 400 }}
      radius="md"
      p="md"
      mt="sm"
    >
      <Stack gap="xs" style={{ textAlign: "left" }}>
        <Text size="xs" fw={700} c="dimmed" style={{ letterSpacing: 0.5 }}>
          RESUMEN DE TRANSACCIONES:
        </Text>
        <Divider />
        <Group justify="space-between">
          <Text size="sm">Representantes Registrados:</Text>
          <Badge color="green" size="lg">
            +{summary.repsCreados}
          </Badge>
        </Group>
        <Group justify="space-between">
          <Text size="sm">Representantes Actualizados:</Text>
          <Badge color="blue" size="lg">
            {summary.repsActualizados}
          </Badge>
        </Group>
        <Group justify="space-between">
          <Text size="sm">Pacientes Importados:</Text>
          <Badge color="green" size="lg">
            +{summary.pacsCreados}
          </Badge>
        </Group>
        {summary.diagsCreados > 0 && (
          <Group justify="space-between">
            <Text size="sm">Diagnósticos Creados:</Text>
            <Badge color="orange" size="lg">
              +{summary.diagsCreados}
            </Badge>
          </Group>
        )}
        {summary.pacsOmitidos > 0 && (
          <Group justify="space-between">
            <Text size="sm">Pacientes Omitidos (Duplicados):</Text>
            <Badge color="red" size="lg">
              {summary.pacsOmitidos}
            </Badge>
          </Group>
        )}
      </Stack>
    </Card>

    <Group justify="center" mt="md" style={{ width: "100%" }}>
      <Button onClick={onClose} style={{ width: 150 }}>
        Cerrar
      </Button>
    </Group>
  </Stack>
);
