import { useState } from "react";
import { Stack, Title, Text, Card, Group, Table, ActionIcon, Center, Loader, Tooltip, Alert } from "@mantine/core";
import { IconPlus, IconEdit, IconTrash, IconAlertCircle } from "@tabler/icons-react";
import { Button } from "../../../components/UI/Button";
import { SearchInput } from "../../../components/UI/SearchInput";
import { useDiagnostics } from "../hooks/useDiagnostics";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { DiagnosticoModal } from "./DiagnosticoModal";
import { ConfirmModal } from "../../../components/UI/ConfirmModal";
import { type Diagnostico } from "../../patients/types";

export function DiagnosticsView() {
  const { canManageCatalogs } = usePermissions();
  const {
    diagnosticos,
    loading,
    handleSaveDiagnostico,
    handleDeleteDiagnostico,
  } = useDiagnostics();

  const [searchQuery, setSearchQuery] = useState("");
  const [modalOpened, setModalOpened] = useState(false);
  const [deleteModalOpened, setDeleteModalOpened] = useState(false);
  const [selectedDiag, setSelectedDiag] = useState<Diagnostico | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filteredDiagnosticos = diagnosticos.filter((d) =>
    d.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (d.descripcion || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleEdit = (diag: Diagnostico) => {
    setSelectedDiag(diag);
    setModalOpened(true);
  };

  const handleAddNew = () => {
    setSelectedDiag(null);
    setModalOpened(true);
  };

  const handleDeleteClick = (diag: Diagnostico) => {
    setSelectedDiag(diag);
    setDeleteModalOpened(true);
  };

  const handleConfirmDelete = async () => {
    if (selectedDiag) {
      setDeleteError(null);
      try {
        await handleDeleteDiagnostico(selectedDiag.id);
        setDeleteModalOpened(false);
        setSelectedDiag(null);
      } catch (err) {
        const errObj = (typeof err === "object" && err !== null ? err : {}) as {
          code?: string;
          message?: string;
        };
        const errMsg = (errObj.message || "").toLowerCase();
        const isPermissionError =
          errObj.code === "42501" ||
          errMsg.includes("row-level security") ||
          errMsg.includes("permisos");
        const isForeignKeyError = errObj.code === "23503";
        const message = isPermissionError
          ? "No tienes permisos para eliminar diagnósticos."
          : isForeignKeyError
          ? "No se pudo eliminar el diagnóstico porque está asociado a pacientes existentes."
          : errObj.message || "No se pudo eliminar el diagnóstico. Intenta nuevamente.";
        setDeleteError(message);
        setDeleteModalOpened(false);
        setSelectedDiag(null);
      }
    }
  };

  return (
    <Stack gap="xl" className="anican-fade-in">
      <Group justify="space-between" align="center">
        <div>
          <Title
            order={1}
            style={{
              letterSpacing: -1,
              color: "var(--anican-azul-oscuro)",
            }}
          >
            Catálogo de Diagnósticos
          </Title>
          <Text c="dimmed">
            Administra los tipos de diagnóstico del sistema Anican
          </Text>
        </div>
        {canManageCatalogs && (
          <Button
            leftSection={<IconPlus size={16} />}
            onClick={handleAddNew}
          >
            Nuevo Diagnóstico
          </Button>
        )}
      </Group>

      {deleteError && (
        <Alert
          icon={<IconAlertCircle size={16} />}
          color="red"
          variant="light"
          withCloseButton
          onClose={() => setDeleteError(null)}
        >
          {deleteError}
        </Alert>
      )}

      <Card withBorder radius="md" p="lg" shadow="xs">
        <Group justify="space-between" mb="md" align="center">
          <div style={{ flexGrow: 1, maxWidth: 350 }}>
            <SearchInput
              placeholder="Buscar por nombre o descripción..."
              onSearchChange={setSearchQuery}
              style={{ width: "100%" }}
            />
          </div>
        </Group>

        {loading && diagnosticos.length === 0 ? (
          <Center style={{ height: "40vh" }}>
            <Loader color="orange" size="xl" type="bars" />
          </Center>
        ) : (
          <div className="anican-table-container">
            <Table striped highlightOnHover verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th style={{ width: canManageCatalogs ? "40%" : "45%" }}>Nombre del Diagnóstico</Table.Th>
                  <Table.Th style={{ width: canManageCatalogs ? "45%" : "55%" }}>Descripción</Table.Th>
                  {canManageCatalogs && (
                    <Table.Th style={{ width: "15%", textAlign: "right" }}>Acciones</Table.Th>
                  )}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {filteredDiagnosticos.length === 0 ? (
                  <Table.Tr>
                    <Table.Td colSpan={canManageCatalogs ? 3 : 2}>
                      <Text ta="center" py="xl" c="dimmed">
                        {searchQuery ? "No se encontraron diagnósticos que coincidan con la búsqueda." : "No hay diagnósticos registrados."}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ) : (
                  filteredDiagnosticos.map((diag) => (
                    <Table.Tr key={diag.id}>
                      <Table.Td>
                        <Text size="sm" fw={600} c="var(--anican-azul-oscuro)">
                          {diag.nombre}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          {diag.descripcion || "—"}
                        </Text>
                      </Table.Td>
                      {canManageCatalogs && (
                        <Table.Td>
                          <Group gap={4} justify="flex-end">
                            <Tooltip label="Editar diagnóstico" position="top" withArrow>
                              <ActionIcon
                                variant="subtle"
                                color="blue"
                                aria-label="Editar diagnóstico"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleEdit(diag);
                                }}
                              >
                                <IconEdit size={16} />
                              </ActionIcon>
                            </Tooltip>
                            <Tooltip label="Eliminar diagnóstico" position="top" withArrow>
                              <ActionIcon
                                variant="subtle"
                                color="red"
                                aria-label="Eliminar diagnóstico"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteClick(diag);
                                }}
                              >
                                <IconTrash size={16} />
                              </ActionIcon>
                            </Tooltip>
                          </Group>
                        </Table.Td>
                      )}
                    </Table.Tr>
                  ))
                )}
              </Table.Tbody>
            </Table>
          </div>
        )}
      </Card>

      {canManageCatalogs && (
        <>
          <DiagnosticoModal
            opened={modalOpened}
            onClose={() => setModalOpened(false)}
            diagnostico={selectedDiag}
            onSave={handleSaveDiagnostico}
          />

          <ConfirmModal
            opened={deleteModalOpened}
            onClose={() => setDeleteModalOpened(false)}
            onConfirm={handleConfirmDelete}
            title="Eliminar Diagnóstico"
            message="¿Estás seguro de que deseas eliminar este diagnóstico? Esta acción no se puede deshacer y fallará si hay pacientes asociados a él."
            confirmLabel="Eliminar"
            confirmColor="red"
          />
        </>
      )}
    </Stack>
  );
}
