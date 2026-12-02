import {
  Badge,
  Center,
  Group,
  Loader,
  Pagination,
  Stack,
  Table,
  Text,
  Tooltip,
} from "@mantine/core";
import { IconBuildingStore, IconUserHeart } from "@tabler/icons-react";
import { SearchInput } from "../../../components/UI/SearchInput";
import { FilterBar } from "../../../components/UI/FilterSystem/FilterBar";
import { type FilterConfig } from "../../../components/UI/FilterSystem/types";
import { formatDate } from "../../../utils/date";
import { type DonacionEntregada, type EntregadasFilters } from "../types";

interface EntregadasDonationsTabProps {
  entregadas: DonacionEntregada[];
  loading: boolean;
  page: number;
  totalPages: number;
  totalCount: number;
  filters: EntregadasFilters;
  initialFilters: EntregadasFilters;
  filterConfigs: FilterConfig[];
  onSearchChange: (val: string) => void;
  onFiltersChange: (filters: EntregadasFilters) => void;
  onPageChange: (page: number) => void;
}

export function EntregadasDonationsTab({
  entregadas,
  loading,
  page,
  totalPages,
  totalCount,
  filters,
  initialFilters,
  filterConfigs,
  onSearchChange,
  onFiltersChange,
  onPageChange,
}: EntregadasDonationsTabProps) {
  return (
    <>
      <Group mb="md" justify="space-between" align="center">
        <div style={{ flexGrow: 1, maxWidth: 350 }}>
          <SearchInput
            placeholder="Buscar egresos por paciente o ayuda..."
            onSearchChange={onSearchChange}
            style={{ width: "100%" }}
          />
        </div>
        <Group gap="sm">
          <FilterBar
            configs={filterConfigs}
            values={filters}
            initialValues={initialFilters}
            onChange={onFiltersChange}
          />
        </Group>
      </Group>

      {loading && entregadas.length === 0 ? (
        <Center style={{ height: "30vh" }}>
          <Loader color="orange" size="xl" type="bars" />
        </Center>
      ) : (
        <>
          <div className="anican-table-container">
            <Table striped highlightOnHover verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th style={{ width: "22%" }}>Beneficiario</Table.Th>
                  <Table.Th style={{ width: "12%" }}>Fecha</Table.Th>
                  <Table.Th style={{ width: "22%" }}>Artículo / Ayuda</Table.Th>
                  <Table.Th style={{ width: "10%" }}>Cantidad</Table.Th>
                  <Table.Th style={{ width: "18%" }}>
                    Costo Equivalente
                  </Table.Th>
                  <Table.Th style={{ width: "8%", textAlign: "center" }}>
                    Soporte
                  </Table.Th>
                  <Table.Th style={{ width: "16%" }}>Observaciones</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {entregadas.length === 0 ? (
                  <Table.Tr>
                    <Table.Td colSpan={7}>
                      <Text ta="center" py="xl" c="dimmed">
                        No se encontraron ayudas entregadas que coincidan con la
                        búsqueda.
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ) : (
                  entregadas.map((e) => (
                    <Table.Tr key={e.id}>
                      <Table.Td>
                        {e.pacientes ? (
                          <Group gap={4}>
                            <IconUserHeart
                              size={14}
                              style={{ color: "var(--anican-naranja)" }}
                            />
                            <Text
                              size="sm"
                              fw={600}
                              c="var(--anican-azul-oscuro)"
                            >
                              {e.pacientes.nombres}
                            </Text>
                          </Group>
                        ) : (
                          <Group gap={4}>
                            <IconBuildingStore
                              size={14}
                              style={{
                                color: "var(--anican-azul-oscuro)",
                              }}
                            />
                            <Text
                              size="sm"
                              fw={600}
                              c="var(--anican-azul-oscuro)"
                            >
                              {e.beneficiario_externo || "Externo"}
                            </Text>
                          </Group>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{formatDate(e.fecha)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">
                          {e.catalogo_ayudas?.nombre_articulo ||
                            "Artículo no encontrado"}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{e.cantidad}</Text>
                      </Table.Td>
                      <Table.Td>
                        {e.moneda === "USD" ? (
                          <Text size="sm" fw={700} c="teal">
                            ${" "}
                            {e.monto_equivalente.toLocaleString("es-ES", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </Text>
                        ) : (
                          <Stack gap={0}>
                            <Text size="sm" fw={700} c="teal">
                              {e.monto_original.toLocaleString("es-ES", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}{" "}
                              {e.moneda}
                            </Text>
                            <Text size="xs" c="dimmed">
                              Equiv: ${" "}
                              {e.monto_equivalente.toLocaleString("es-ES", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}{" "}
                              USD
                            </Text>
                          </Stack>
                        )}
                      </Table.Td>
                      <Table.Td style={{ textAlign: "center" }}>
                        {e.con_soporte ? (
                          <Tooltip label="Físico archivado en sede" withArrow>
                            <Badge color="green" size="sm" variant="light">
                              Sí
                            </Badge>
                          </Tooltip>
                        ) : (
                          <Tooltip label="Sin comprobante físico" withArrow>
                            <Badge color="red" size="sm" variant="light">
                              No
                            </Badge>
                          </Tooltip>
                        )}
                      </Table.Td>
                      <Table.Td style={{ minWidth: 150 }}>
                        <Text
                          size="sm"
                          c="dimmed"
                          style={{
                            whiteSpace: "normal",
                            wordBreak: "break-word",
                          }}
                        >
                          {e.observaciones || "—"}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  ))
                )}
              </Table.Tbody>
            </Table>
          </div>

          {totalPages > 1 && (
            <Group justify="space-between" mt="md" align="center">
              <Text size="xs" c="dimmed">
                Mostrando {entregadas.length} de {totalCount} egresos
              </Text>
              <Pagination
                total={totalPages}
                value={page}
                onChange={onPageChange}
                color="orange"
                size="sm"
                withEdges
              />
            </Group>
          )}
        </>
      )}
    </>
  );
}
