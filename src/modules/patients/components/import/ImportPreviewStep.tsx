import React from "react";
import {
  Badge,
  Button as MantineButton,
  Group,
  ScrollArea,
  Stack,
  Table,
  Text,
} from "@mantine/core";
import { IconRefresh } from "@tabler/icons-react";
import { Button } from "../../../../components/UI/Button";
import { type ParsedRecord } from "../../utils/importParser";

interface ImportPreviewStepProps {
  records: ParsedRecord[];
  totalValid: number;
  totalInvalid: number;
  permissionsLoading: boolean;
  onBackToUpload: () => void;
  onClose: () => void;
  onCheckConflicts: () => Promise<void> | void;
}

export const ImportPreviewStep: React.FC<ImportPreviewStepProps> = ({
  records,
  totalValid,
  totalInvalid,
  permissionsLoading,
  onBackToUpload,
  onClose,
  onCheckConflicts,
}) => (
  <Stack gap="md" py="xs">
    <Group justify="space-between">
      <div>
        <Text size="sm" c="dimmed">
          Revisa los datos leídos de tu archivo Excel. Corrige los errores en el
          archivo y vuelve a cargarlo si es necesario.
        </Text>
      </div>
      <Group gap="xs">
        <Badge color="green" variant="light" size="lg">
          {totalValid} Válidos
        </Badge>
        {totalInvalid > 0 && (
          <Badge color="red" variant="light" size="lg">
            {totalInvalid} Con errores
          </Badge>
        )}
      </Group>
    </Group>

    <ScrollArea
      role="region"
      aria-label="Vista previa de registros a importar"
      tabIndex={0}
      style={{ height: 450 }}
      scrollbarSize={8}
      type="always"
    >
      <Table
        stickyHeader
        striped
        highlightOnHover
        withTableBorder
        verticalSpacing="xs"
        horizontalSpacing="sm"
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th scope="col">Fila</Table.Th>
            <Table.Th scope="col">Estado</Table.Th>
            <Table.Th scope="col">Cédula Rep.</Table.Th>
            <Table.Th scope="col">Representante</Table.Th>
            <Table.Th scope="col">Paciente</Table.Th>
            <Table.Th scope="col">Nacimiento</Table.Th>
            <Table.Th scope="col">Diagnóstico</Table.Th>
            <Table.Th scope="col">Detalles / Errores</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {records.map((r) => (
            <Table.Tr key={r.index}>
              <Table.Td>
                <Text size="xs" c="dimmed">
                  {r.index}
                </Text>
              </Table.Td>
              <Table.Td>
                <Badge
                  color={r.isValid ? "green" : "red"}
                  variant="filled"
                  size="sm"
                >
                  {r.isValid ? "Listo" : "Error"}
                </Badge>
              </Table.Td>
              <Table.Td>
                <Text size="xs" fw={500}>
                  {r.rep.cedula}
                </Text>
              </Table.Td>
              <Table.Td>
                <Text size="xs">{r.rep.nombres}</Text>
              </Table.Td>
              <Table.Td>
                <Text size="xs" fw={500}>
                  {r.pac.nombres} {r.pac.apellidos}
                </Text>
              </Table.Td>
              <Table.Td>
                <Text size="xs">{r.pac.fecha_nacimiento}</Text>
              </Table.Td>
              <Table.Td>
                <Text size="xs" truncate style={{ maxWidth: 150 }}>
                  {r.pac.diagnostico || "—"}
                </Text>
              </Table.Td>
              <Table.Td>
                {r.isValid ? (
                  <Text size="xs" c="dimmed">
                    Campos correctos.
                  </Text>
                ) : (
                  <Stack gap={2}>
                    {r.errors.map((err, i) => (
                      <Text
                        key={i}
                        size="xs"
                        c="red"
                        fw={500}
                        style={{ lineHeight: 1.1 }}
                      >
                        • {err}
                      </Text>
                    ))}
                  </Stack>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>

    <Group justify="space-between" mt="md">
      <MantineButton
        variant="subtle"
        color="gray"
        leftSection={<IconRefresh size={16} />}
        onClick={onBackToUpload}
      >
        Cargar otro archivo
      </MantineButton>
      <Group gap="xs">
        <Button variant="outline" color="gray" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          onClick={() => void onCheckConflicts()}
          disabled={totalValid === 0 || permissionsLoading}
        >
          Siguiente (Verificar Base de Datos)
        </Button>
      </Group>
    </Group>
  </Stack>
);
