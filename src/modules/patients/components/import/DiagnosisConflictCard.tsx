import React from "react";
import {
  Card,
  Group,
  SegmentedControl,
  Select,
  Stack,
  Text,
} from "@mantine/core";
import { type DiagSelectOption } from "../../hooks/usePatientImport";
import { type DiagnosisConflict } from "../../utils/importParser";

interface DiagnosisConflictCardProps {
  conflict: DiagnosisConflict;
  diagOptions: DiagSelectOption[];
  canCreateDiagnosis: boolean;
  onResolutionChange: (
    normalizedKey: string,
    resolution: "MAP_EXISTING" | "CREATE_NEW",
  ) => void;
  onSelectChange: (normalizedKey: string, selectedDiagId: string) => void;
}

export const DiagnosisConflictCard: React.FC<DiagnosisConflictCardProps> =
  React.memo(
    ({
      conflict,
      diagOptions,
      canCreateDiagnosis,
      onResolutionChange,
      onSelectChange,
    }) => (
      <Card withBorder p="md" radius="md">
        <Stack gap="sm">
          <Group justify="space-between" align="center" wrap="wrap">
            <div style={{ flex: 1, minWidth: 200 }}>
              <Text size="xs" c="dimmed">
                En el Excel ({conflict.count}{" "}
                {conflict.count === 1 ? "paciente" : "pacientes"}):
              </Text>
              <Text size="sm" fw={700} c="var(--anican-naranja)">
                {conflict.rawName}
              </Text>
            </div>
            <div style={{ width: 250 }}>
              <Text size="xs" fw={600} mb={4}>
                Acción a tomar:
              </Text>
              <SegmentedControl
                color="orange"
                size="xs"
                fullWidth
                data={[
                  {
                    label: "Vincular Existente",
                    value: "MAP_EXISTING",
                    disabled: diagOptions.length === 0,
                  },
                  {
                    label: "Crear Nuevo",
                    value: "CREATE_NEW",
                    disabled: !canCreateDiagnosis,
                  },
                ]}
                value={conflict.resolution}
                onChange={(val) =>
                  onResolutionChange(
                    conflict.normalizedKey,
                    val as "MAP_EXISTING" | "CREATE_NEW",
                  )
                }
              />
            </div>
          </Group>

          {conflict.resolution === "MAP_EXISTING" && (
            <Select
              size="xs"
              label="Seleccionar diagnóstico almacenado en el sistema"
              placeholder="Busca o selecciona un diagnóstico..."
              searchable
              limit={50}
              maxDropdownHeight={220}
              comboboxProps={{
                withinPortal: true,
                transitionProps: { duration: 0 },
              }}
              nothingFoundMessage="No se encontraron diagnósticos"
              data={diagOptions}
              value={conflict.selectedDiagId || null}
              onChange={(val) =>
                onSelectChange(conflict.normalizedKey, val || "")
              }
              error={
                !conflict.selectedDiagId
                  ? canCreateDiagnosis
                    ? "Debes seleccionar un diagnóstico o cambiar a 'Crear Nuevo'"
                    : "Debes seleccionar un diagnóstico existente"
                  : undefined
              }
            />
          )}
        </Stack>
      </Card>
    ),
  );
