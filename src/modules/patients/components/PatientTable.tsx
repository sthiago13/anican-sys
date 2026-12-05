import React, { useState } from "react";
import { Table, Badge, Group, Text, Tooltip } from "@mantine/core";
import { IconPencil, IconActivity } from "@tabler/icons-react";
import { IconButton } from "../../../components/UI/IconButton";
import { ConfirmModal } from "../../../components/UI/ConfirmModal";
import { RepresentanteInfoModal } from "./RepresentanteInfoModal";
import { EditPatientModal } from "./EditPatientModal";
import { type Paciente, type Representante, type Diagnostico } from "../types";
import { formatDate, calculateAge } from "../../../utils/date";
import { FilterDropdown } from "../../../components/UI/FilterDropdown";

export interface PacienteTableProps {
  pacientes: Paciente[];
  representantes?: Representante[];
  diagnosticos: Diagnostico[];
  onUpdateStatus?: (id: string, estado: Paciente["estado"]) => void;
  onUpdatePaciente?: (
    pacienteId: string,
    pacienteData: {
      nombres: string;
      apellidos: string;
      fecha_nacimiento: string;
      id_diagnostico?: string;
      sexo?: string;
      estado: Paciente["estado"];
    },
    representanteId: string,
    representanteData: {
      cedula: string;
      nombres: string;
      telefono_1?: string;
      telefono_2?: string;
      residencia?: string;
    },
  ) => Promise<void>;
}

export const PacienteTable: React.FC<PacienteTableProps> = ({
  pacientes,
  diagnosticos,
  onUpdateStatus,
  onUpdatePaciente,
}) => {
  const [editModalOpened, setEditModalOpened] = useState(false);
  const [selectedPaciente, setSelectedPaciente] = useState<Paciente | null>(
    null,
  );
  const [selectedRepInfo, setSelectedRepInfo] = useState<Representante | null>(
    null,
  );
  const [modalOpened, setModalOpened] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    paciente: Paciente;
    nuevoEstado: Paciente["estado"];
  } | null>(null);

  const handleEditPaciente = (paciente: Paciente) => {
    setSelectedPaciente(paciente);
    setEditModalOpened(true);
  };

  const handleRequestStatusChange = (
    paciente: Paciente,
    nuevoEstado: Paciente["estado"],
  ) => {
    if (nuevoEstado === paciente.estado || !onUpdateStatus) return;
    if (nuevoEstado === "Fallecido" || nuevoEstado === "Inactivo") {
      setPendingStatusChange({ paciente, nuevoEstado });
      return;
    }
    onUpdateStatus(paciente.id, nuevoEstado);
  };

  const handleConfirmStatusChange = () => {
    if (!pendingStatusChange || !onUpdateStatus) return;
    onUpdateStatus(
      pendingStatusChange.paciente.id,
      pendingStatusChange.nuevoEstado,
    );
    setPendingStatusChange(null);
  };

  const selectedRepresentante = selectedPaciente?.representante || null;

  const getStatusColor = (estado: Paciente["estado"]) => {
    switch (estado) {
      case "Activo":
        return "teal";
      case "Fallecido":
        return "gray";
      case "Inactivo":
        return "orange";
      default:
        return "gray";
    }
  };

  const rows = pacientes.map((paciente) => {
    const rep = paciente.representante;
    const edad = paciente.edad ?? calculateAge(paciente.fecha_nacimiento);

    return (
      <Table.Tr key={paciente.id}>
        <Table.Td>
          <Text fw={600} size="sm" c="var(--anican-azul-oscuro)">
            {paciente.nombres} {paciente.apellidos}
          </Text>
        </Table.Td>
        <Table.Td>
          <Text size="sm">{paciente.diagnostico_nombre || "—"}</Text>
        </Table.Td>
        <Table.Td>
          <Text size="sm" c="dimmed">
            {paciente.sexo || "—"}
          </Text>
        </Table.Td>
        <Table.Td>
          <Text size="sm" c="dimmed">
            {formatDate(paciente.fecha_nacimiento)}
          </Text>
        </Table.Td>
        <Table.Td>
          <Text size="sm" c="dimmed">
            {edad !== null && edad !== undefined ? `${edad} ${edad === 1 ? "año" : "años"}` : "—"}
          </Text>
        </Table.Td>
        <Table.Td>
          <Badge
            color={getStatusColor(paciente.estado)}
            variant="light"
            radius="sm"
          >
            {paciente.estado}
          </Badge>
        </Table.Td>
        <Table.Td>
          {rep ? (
            <Badge
              component="button"
              type="button"
              variant="light"
              color="orange"
              size="sm"
              radius="sm"
              className="anican-clickable-badge"
              aria-label={`Ver información del representante ${paciente.representante_nombre}`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedRepInfo(rep);
                setModalOpened(true);
              }}
            >
              {paciente.representante_nombre}
            </Badge>
          ) : (
            <Text size="sm" c="dimmed">
              {paciente.representante_nombre || "—"}
            </Text>
          )}
        </Table.Td>
        <Table.Td>
          <Group gap={8} justify="flex-end">
            <Tooltip label="Editar Paciente">
              <IconButton
                icon={<IconPencil size={16} stroke={1.5} />}
                color="blue"
                aria-label={`Editar paciente ${paciente.nombres} ${paciente.apellidos}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleEditPaciente(paciente);
                }}
              />
            </Tooltip>
            <Tooltip label="Cambiar Estado">
              <div>
                <FilterDropdown
                  icon={<IconActivity size={16} stroke={1.5} />}
                  buttonType={IconButton}
                  label="Estado"
                  ariaLabel={`Cambiar estado de ${paciente.nombres} ${paciente.apellidos}`}
                  options={[
                    { value: "Activo", label: "Activo" },
                    { value: "Inactivo", label: "Inactivo" },
                    { value: "Fallecido", label: "Fallecido" },
                  ]}
                  selectedValue={paciente.estado}
                  onSelect={(value) =>
                    handleRequestStatusChange(
                      paciente,
                      value as Paciente["estado"],
                    )
                  }
                />
              </div>
            </Tooltip>
          </Group>
        </Table.Td>
      </Table.Tr>
    );
  });

  return (
    <div className="anican-table-container">
      <Table striped highlightOnHover verticalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th style={{ width: "18%" }}>Paciente</Table.Th>
            <Table.Th style={{ width: "18%" }}>Diagnóstico</Table.Th>
            <Table.Th style={{ width: "8%" }}>Sexo</Table.Th>
            <Table.Th style={{ width: "11%" }}>Fecha Nac.</Table.Th>
            <Table.Th style={{ width: "8%" }}>Edad</Table.Th>
            <Table.Th style={{ width: "10%" }}>Estado</Table.Th>
            <Table.Th style={{ width: "16%" }}>Representante</Table.Th>
            <Table.Th style={{ width: "11%", textAlign: "right" }}>Acciones</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.length > 0 ? (
            rows
          ) : (
            <Table.Tr>
              <Table.Td colSpan={8}>
                <Text ta="center" py="xl" c="dimmed">
                  No se encontraron pacientes que coincidan con la búsqueda.
                </Text>
              </Table.Td>
            </Table.Tr>
          )}
        </Table.Tbody>
      </Table>
      <EditPatientModal
        opened={editModalOpened}
        onClose={() => {
          setEditModalOpened(false);
          setSelectedPaciente(null);
        }}
        paciente={selectedPaciente}
        representante={selectedRepresentante}
        diagnosticos={diagnosticos}
        onSave={onUpdatePaciente || (async () => {})}
      />
      <RepresentanteInfoModal
        opened={modalOpened}
        onClose={() => setModalOpened(false)}
        representante={selectedRepInfo}
      />
      <ConfirmModal
        opened={pendingStatusChange !== null}
        onClose={() => setPendingStatusChange(null)}
        onConfirm={handleConfirmStatusChange}
        title="Confirmar cambio de estado"
        message={
          pendingStatusChange
            ? `¿Estás seguro de que deseas cambiar el estado de ${pendingStatusChange.paciente.nombres} ${pendingStatusChange.paciente.apellidos} a "${pendingStatusChange.nuevoEstado}"?`
            : ""
        }
        confirmLabel={`Marcar como ${pendingStatusChange?.nuevoEstado ?? ""}`}
        confirmColor={
          pendingStatusChange?.nuevoEstado === "Fallecido" ? "red" : "orange"
        }
      />
    </div>
  );
};
