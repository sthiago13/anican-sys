import {
  Badge,
  Center,
  Group,
  Loader,
  Pagination,
  Table,
  Text,
} from "@mantine/core";
import { SearchInput } from "../../../components/UI/SearchInput";
import { FilterBar } from "../../../components/UI/FilterSystem/FilterBar";
import { type FilterConfig } from "../../../components/UI/FilterSystem/types";
import { formatDate } from "../../../utils/date";
import { formatMoney, formatUsd } from "../../../utils/currency";
import { type DonacionRecibida, type RecibidasFilters } from "../types";

interface RecibidasDonationsTabProps {
  recibidas: DonacionRecibida[];
  loading: boolean;
  page: number;
  totalPages: number;
  totalCount: number;
  filters: RecibidasFilters;
  initialFilters: RecibidasFilters;
  filterConfigs: FilterConfig[];
  onSearchChange: (val: string) => void;
  onFiltersChange: (filters: RecibidasFilters) => void;
  onPageChange: (page: number) => void;
}

export function RecibidasDonationsTab({
  recibidas,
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
}: RecibidasDonationsTabProps) {
  return (
    <>
      <div className="anican-toolbar-row" style={{ marginBottom: 16 }}>
        <div className="anican-toolbar-search">
          <SearchInput
            placeholder="Buscar ingresos por donante..."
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

      {loading && recibidas.length === 0 ? (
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
                  <Table.Th style={{ width: "10%" }}>Fecha</Table.Th>
                  <Table.Th style={{ width: "18%" }}>
                    Detalle / Descripción
                  </Table.Th>
                  <Table.Th style={{ width: "15%" }}>Monto</Table.Th>
                  <Table.Th style={{ width: "32%" }}>Observaciones</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {recibidas.length === 0 ? (
                  <Table.Tr>
                    <Table.Td colSpan={5}>
                      <Text ta="center" py="xl" c="dimmed">
                        No se encontraron donaciones recibidas que coincidan con
                        la búsqueda.
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ) : (
                  recibidas.map((r) => (
                    <Table.Tr key={r.id}>
                      <Table.Td>
                        <Text
                          size="sm"
                          fw={600}
                          c="var(--anican-azul-oscuro)"
                        >
                          {r.entidad_donante}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{formatDate(r.fecha)}</Text>
                      </Table.Td>

                      <Table.Td>
                        {r.catalogo_ayudas && (
                          <Badge
                            color="gray"
                            variant="light"
                            size="xs"
                            mb={4}
                            style={{
                              display: "block",
                              width: "fit-content",
                            }}
                          >
                            {r.catalogo_ayudas.nombre_articulo}
                          </Badge>
                        )}
                        <Text
                          size="sm"
                          style={{
                            whiteSpace: "normal",
                            wordBreak: "break-word",
                          }}
                        >
                          {r.monto_o_cantidad}
                        </Text>
                      </Table.Td>

                      <Table.Td>
                        {r.monto_original != null && r.moneda ? (
                          <Text
                            size="sm"
                            fw={700}
                            c="teal"
                            style={{ fontVariantNumeric: "tabular-nums" }}
                          >
                            {formatMoney(r.monto_original, r.moneda)}
                          </Text>
                        ) : (
                          <Text size="sm" c="dimmed">
                            —
                          </Text>
                        )}
                        {r.monto_equivalente_usd != null && (
                          <Text
                            size="xs"
                            c="dimmed"
                            style={{ fontVariantNumeric: "tabular-nums" }}
                          >
                            Equiv: {formatUsd(r.monto_equivalente_usd, { withCode: true })}
                          </Text>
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
                          {r.observaciones || "—"}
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
                Mostrando {recibidas.length} de {totalCount} ingresos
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
