import React from "react";
import {
  Card,
  Divider,
  Group,
  SegmentedControl,
  Table,
  Text,
} from "@mantine/core";
import { type RepresentativeConflict } from "../../utils/importParser";

interface RepresentativeConflictCardProps {
  conflict: RepresentativeConflict;
  onResolutionChange: (
    cedula: string,
    resolution: "UPDATE" | "KEEP_EXISTING",
  ) => void;
}

export const RepresentativeConflictCard: React.FC<RepresentativeConflictCardProps> =
  React.memo(({ conflict, onResolutionChange }) => {
    const nombresDiff = conflict.dbData.nombres !== conflict.excelData.nombres;
    const phonesDiff =
      (conflict.dbData.telefono_1 || "") !==
        (conflict.excelData.telefono_1 || "") ||
      (conflict.dbData.telefono_2 || "") !==
        (conflict.excelData.telefono_2 || "");
    const residenciaDiff =
      (conflict.dbData.residencia || "") !==
      (conflict.excelData.residencia || "");

    return (
      <Card withBorder p="sm" radius="md">
        <Group justify="space-between" align="center" wrap="wrap" gap="md">
          <div style={{ flex: 1, minWidth: 280 }}>
            <Text size="xs" c="dimmed">
              Cédula:{" "}
              <strong style={{ color: "var(--anican-text)" }}>
                {conflict.cedula}
              </strong>
            </Text>
            <Divider my={6} color="var(--anican-border)" />
            <Table.ScrollContainer minWidth={420}>
              <Table
                withColumnBorders
                verticalSpacing="xs"
                horizontalSpacing="sm"
              >
              <Table.Thead>
                <Table.Tr>
                  <Table.Th scope="col">Campo</Table.Th>
                  <Table.Th scope="col">En el Sistema (BD)</Table.Th>
                  <Table.Th scope="col">En el Excel</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                <Table.Tr>
                  <Table.Td>Nombres</Table.Td>
                  <Table.Td>{conflict.dbData.nombres}</Table.Td>
                  <Table.Td
                    style={{
                      color: nombresDiff ? "var(--anican-naranja)" : "inherit",
                      fontWeight: nombresDiff ? 600 : "normal",
                    }}
                  >
                    {conflict.excelData.nombres}
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td>Teléfonos</Table.Td>
                  <Table.Td>
                    {conflict.dbData.telefono_1 || "—"} /{" "}
                    {conflict.dbData.telefono_2 || "—"}
                  </Table.Td>
                  <Table.Td
                    style={{
                      color: phonesDiff ? "var(--anican-naranja)" : "inherit",
                    }}
                  >
                    {conflict.excelData.telefono_1 || "—"} /{" "}
                    {conflict.excelData.telefono_2 || "—"}
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td>Residencia</Table.Td>
                  <Table.Td>{conflict.dbData.residencia || "—"}</Table.Td>
                  <Table.Td
                    style={{
                      color: residenciaDiff
                        ? "var(--anican-naranja)"
                        : "inherit",
                    }}
                  >
                    {conflict.excelData.residencia || "—"}
                  </Table.Td>
                </Table.Tr>
              </Table.Tbody>
            </Table>
            </Table.ScrollContainer>
          </div>
          <div style={{ width: 180, flexShrink: 0 }}>
            <Text size="xs" fw={600} mb={4}>
              Acción a tomar:
            </Text>
            <SegmentedControl
              color="orange"
              size="xs"
              data={[
                { label: "Actualizar", value: "UPDATE" },
                { label: "Mantener", value: "KEEP_EXISTING" },
              ]}
              value={conflict.resolution}
              onChange={(val) =>
                onResolutionChange(
                  conflict.cedula,
                  val as "UPDATE" | "KEEP_EXISTING",
                )
              }
            />
          </div>
        </Group>
      </Card>
    );
  });
