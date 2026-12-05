import React from "react";
import { Card, Group, SegmentedControl, Text } from "@mantine/core";
import { type PatientConflict } from "../../utils/importParser";

interface PatientConflictCardProps {
  conflict: PatientConflict;
  onResolutionChange: (
    excelIndex: number,
    resolution: "SKIP" | "DUPLICATE",
  ) => void;
}

export const PatientConflictCard: React.FC<PatientConflictCardProps> =
  React.memo(({ conflict, onResolutionChange }) => (
    <Card withBorder p="sm" radius="md">
      <Group justify="space-between" align="center">
        <div style={{ flex: 1 }}>
          <Text size="xs" fw={700} c="orange">
            Paciente: {conflict.excelData.nombres}{" "}
            {conflict.excelData.apellidos}
          </Text>
          <Text size="xs" c="dimmed">
            Tutor: {conflict.repNombres} ({conflict.repCedula}) | Nacimiento:{" "}
            {conflict.excelData.fecha_nacimiento}
          </Text>
          <Text size="xs" c="red" mt={4} fw={500}>
            ⚠️ Este paciente ya se encuentra registrado con ese mismo
            representante y fecha de nacimiento.
          </Text>
        </div>
        <div style={{ width: 220, marginLeft: 16 }}>
          <Text size="xs" fw={600} mb={4}>
            Acción a tomar:
          </Text>
          <SegmentedControl
            color="orange"
            size="xs"
            data={[
              { label: "Omitir Importación", value: "SKIP" },
              { label: "Forzar Duplicado", value: "DUPLICATE" },
            ]}
            value={conflict.resolution}
            onChange={(val) =>
              onResolutionChange(
                conflict.excelIndex,
                val as "SKIP" | "DUPLICATE",
              )
            }
          />
        </div>
      </Group>
    </Card>
  ));
