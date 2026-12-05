import {
  Badge,
  Center,
  Group,
  Loader,
  Pagination,
  Table,
  Text,
} from "@mantine/core";
import { IconEye } from "@tabler/icons-react";
import { Button } from "../../../components/UI/Button";
import { SearchInput } from "../../../components/UI/SearchInput";
import { FilterBar } from "../../../components/UI/FilterSystem/FilterBar";
import { type FilterConfig } from "../../../components/UI/FilterSystem/types";
import { formatDate } from "../../../utils/date";
import { formatUsd } from "../../../utils/currency";
import { type DonacionPendiente, type PendientesFilters } from "../types";

interface PendientesDonationsTabProps {
  pendientes: DonacionPendiente[];
  loading: boolean;
  page: number;
  totalPages: number;
  totalCount: number;
  filters: PendientesFilters;
  initialFilters: PendientesFilters;
  filterConfigs: FilterConfig[];
  onSearchChange: (val: string) => void;
  onFiltersChange: (filters: PendientesFilters) => void;
  onPageChange: (page: number) => void;
  onSelectPendiente: (donacion: DonacionPendiente) => void;
}

export function PendientesDonationsTab({
  pendientes,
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
  onSelectPendiente,
}: PendientesDonationsTabProps) {
  return (
    <>
      <div className="anican-toolbar-row" style={{ marginBottom: 16 }}>
        <div className="anican-toolbar-search">
          <SearchInput
            placeholder="Buscar pendientes por donante o referencia..."
            onSearchChange={onSearchChange}
            style={{ width: "100%" }}
          />
        </div>
        <FilterBar
          configs={filterConfigs}
          values={filters}
          initialValues={initialFilters}
          onChange={onFiltersChange}
        />
      </div>

      {loading && pendientes.length === 0 ? (
        <Center style={{ height: "30vh" }}>
          <Loader color="orange" size="xl" type="bars" />
        </Center>
      ) : (
        <>
          <div className="anican-table-container">
            <Table striped highlightOnHover verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th style={{ width: "22%" }}>
                    Donante / Benefactor
                  </Table.Th>
                  <Table.Th style={{ width: "12%" }}>Fecha</Table.Th>
                  <Table.Th style={{ width: "22%" }}>
                    Monto / Descripción
                  </Table.Th>
                  <Table.Th style={{ width: "18%" }}>Método / Ref</Table.Th>
                  <Table.Th style={{ width: "12%" }}>Estado</Table.Th>
                  <Table.Th style={{ width: "14%" }} ta="center">
                    Acción
                  </Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {pendientes.length === 0 ? (
                  <Table.Tr>
                    <Table.Td colSpan={6}>
                      <Text ta="center" py="xl" c="dimmed">
                        No hay donaciones pendientes registradas.
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ) : (
                  pendientes.map((p) => (
                    <Table.Tr key={p.id}>
                      <Table.Td>
                        <Text
                          size="sm"
                          fw={600}
                          c="var(--anican-azul-oscuro)"
                        >
                          {p.entidad_donante}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{formatDate(p.fecha)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" fw={600}>
                          {p.monto_o_cantidad}
                        </Text>
                        {p.destino_donacion && (
                          <Text size="xs" c="dimmed" mt={2}>
                            Destino: {p.destino_donacion}
                          </Text>
                        )}
                        {p.monto_equivalente_usd != null && (
                          <Text
                            size="xs"
                            c="teal"
                            fw={700}
                            style={{ fontVariantNumeric: "tabular-nums" }}
                          >
                            {formatUsd(p.monto_equivalente_usd, { withCode: true })}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Badge variant="outline" color="blue" size="xs">
                          {p.metodo_ingreso || "Web Landing"}
                        </Badge>
                        {p.referencia && (
                          <Text size="xs" c="dimmed" mt={2}>
                            Ref: {p.referencia}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Badge
                          color={
                            p.estado === "Aprobado"
                              ? "teal"
                              : p.estado === "Rechazado"
                                ? "red"
                                : "orange"
                          }
                          variant="light"
                          size="sm"
                        >
                          {p.estado}
                        </Badge>
                      </Table.Td>
                      <Table.Td ta="center">
                        <Button
                          size="xs"
                          variant={
                            p.estado === "Pendiente" ? "filled" : "outline"
                          }
                          color={p.estado === "Pendiente" ? "orange" : "gray"}
                          leftSection={<IconEye size={14} />}
                          onClick={() => onSelectPendiente(p)}
                        >
                          {p.estado === "Pendiente" ? "Verificar" : "Detalle"}
                        </Button>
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
                Mostrando {pendientes.length} de {totalCount} registros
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
