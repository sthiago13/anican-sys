import React from "react";
import {
  Alert,
  Button as MantineButton,
  Group,
  ScrollArea,
  Stack,
  Text,
  ThemeIcon,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconExclamationMark,
  IconStethoscope,
  IconUserCheck,
} from "@tabler/icons-react";
import { Button } from "../../../../components/UI/Button";
import { type DiagSelectOption } from "../../hooks/usePatientImport";
import {
  type DiagnosisConflict,
  type PatientConflict,
  type RepresentativeConflict,
} from "../../utils/importParser";
import { DiagnosisConflictCard } from "./DiagnosisConflictCard";
import { PatientConflictCard } from "./PatientConflictCard";
import { RepresentativeConflictCard } from "./RepresentativeConflictCard";

interface ImportConflictsStepProps {
  repConflicts: RepresentativeConflict[];
  pacConflicts: PatientConflict[];
  diagConflicts: DiagnosisConflict[];
  diagOptions: DiagSelectOption[];
  canManageCatalogs: boolean;
  confirmDisabled: boolean;
  onRepResolutionChange: (
    cedula: string,
    resolution: "UPDATE" | "KEEP_EXISTING",
  ) => void;
  onPacResolutionChange: (
    excelIndex: number,
    resolution: "SKIP" | "DUPLICATE",
  ) => void;
  onDiagResolutionChange: (
    normalizedKey: string,
    resolution: "MAP_EXISTING" | "CREATE_NEW",
  ) => void;
  onDiagSelectChange: (normalizedKey: string, selectedDiagId: string) => void;
  onBackToPreview: () => void;
  onClose: () => void;
  onConfirmImport: () => Promise<void> | void;
}

export const ImportConflictsStep: React.FC<ImportConflictsStepProps> = ({
  repConflicts,
  pacConflicts,
  diagConflicts,
  diagOptions,
  canManageCatalogs,
  confirmDisabled,
  onRepResolutionChange,
  onPacResolutionChange,
  onDiagResolutionChange,
  onDiagSelectChange,
  onBackToPreview,
  onClose,
  onConfirmImport,
}) => (
  <Stack gap="md" py="xs">
    <Text size="sm" c="dimmed">
      Hemos encontrado registros en el Excel que ya existen en el sistema. Toma
      una decisión para cada caso antes de guardar:
    </Text>

    <ScrollArea style={{ height: 400 }} scrollbarSize={8} type="always">
      <Stack gap="lg" pr="xs">
        {repConflicts.length > 0 && (
          <div>
            <Group gap="xs" mb="sm">
              <ThemeIcon color="blue" size="sm" radius="xl">
                <IconUserCheck size={14} />
              </ThemeIcon>
              <Text fw={700} c="var(--anican-azul-oscuro)">
                Representantes con Cédula Registrada ({repConflicts.length})
              </Text>
            </Group>
            <Stack gap="sm">
              {repConflicts.map((c) => (
                <RepresentativeConflictCard
                  key={c.cedula}
                  conflict={c}
                  onResolutionChange={onRepResolutionChange}
                />
              ))}
            </Stack>
          </div>
        )}

        {pacConflicts.length > 0 && (
          <div>
            <Group gap="xs" mb="sm" mt="md">
              <ThemeIcon color="yellow" size="sm" radius="xl">
                <IconExclamationMark size={14} />
              </ThemeIcon>
              <Text fw={700} c="var(--anican-azul-oscuro)">
                Pacientes con Datos Coincidentes ({pacConflicts.length})
              </Text>
            </Group>
            <Stack gap="sm">
              {pacConflicts.map((c) => (
                <PatientConflictCard
                  key={c.excelIndex}
                  conflict={c}
                  onResolutionChange={onPacResolutionChange}
                />
              ))}
            </Stack>
          </div>
        )}

        {diagConflicts.length > 0 && (
          <div>
            <Group gap="xs" mb="sm" mt="md">
              <ThemeIcon color="orange" size="sm" radius="xl">
                <IconStethoscope size={14} />
              </ThemeIcon>
              <Text fw={700} c="var(--anican-azul-oscuro)">
                Diagnósticos no Reconocidos ({diagConflicts.length})
              </Text>
            </Group>

            {!canManageCatalogs && (
              <Alert
                color="orange"
                icon={<IconAlertCircle size={16} />}
                radius="md"
                mb="sm"
              >
                <Text size="xs">
                  Solo los administradores pueden crear diagnósticos nuevos.
                  Debes vincular cada diagnóstico a uno existente en el sistema
                  (o solicitar a un administrador crearlo primero si no aparece
                  en el catálogo).
                </Text>
              </Alert>
            )}

            <Stack gap="sm">
              {diagConflicts.map((d) => (
                <DiagnosisConflictCard
                  key={d.normalizedKey}
                  conflict={d}
                  diagOptions={diagOptions}
                  canCreateDiagnosis={canManageCatalogs}
                  onResolutionChange={onDiagResolutionChange}
                  onSelectChange={onDiagSelectChange}
                />
              ))}
            </Stack>
          </div>
        )}
      </Stack>
    </ScrollArea>

    <Group justify="space-between" mt="md">
      <MantineButton variant="subtle" color="gray" onClick={onBackToPreview}>
        Volver al Listado
      </MantineButton>
      <Group gap="xs">
        <Button variant="outline" color="gray" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={confirmDisabled}
          onClick={() => void onConfirmImport()}
        >
          Confirmar e Importar
        </Button>
      </Group>
    </Group>
  </Stack>
);
