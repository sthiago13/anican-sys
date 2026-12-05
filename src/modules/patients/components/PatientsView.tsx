import { useState, useMemo } from "react";
import {
  Stack,
  Group,
  Text,
  Card,
  Center,
  Loader,
  Pagination,
} from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconUsers,
  IconCheck,
  IconCalendar,
  IconStethoscope,
  IconUpload,
} from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../../components/UI/Button";
import { ExportButton } from "../../../components/UI/ExportButton";
import { PageTitle } from "../../../components/UI/PageTitle";
import { SearchInput } from "../../../components/UI/SearchInput";
import { FilterBar } from "../../../components/UI/FilterSystem/FilterBar";
import { type FilterConfig } from "../../../components/UI/FilterSystem/types";
import { PacienteTable } from "./PatientTable";
import { usePatients } from "../hooks/usePatients";
import GenderIcon from "../../../components/UI/gendersIcon";
import { ImportModal } from "./ImportModal";
import { type PatientFilters } from "../types";
import { exportToExcel, exportToCSV, type ColumnDefinition } from "../../../utils/exportUtils";
import { calculateAge } from "../../../utils/date";
import { getErrorMessage } from "../../../utils/error";
import { type Paciente } from "../types";
import dayjs from "dayjs";

const initialFilters: PatientFilters = {
  estado: "Todos",
  sexo: "Todos",
  diagnostico: "Todos",
  edad: {
    min: null,
    max: null,
  },
  nacimiento: {
    year: "Todos",
    month: "Todos",
    day: "Todos",
  },
};

const patientExportColumns: ColumnDefinition<Paciente>[] = [
  { header: "Nombres", accessor: (p) => p.nombres },
  { header: "Apellidos", accessor: (p) => p.apellidos },
  { header: "Sexo", accessor: (p) => p.sexo || "—" },
  { header: "Fecha Nacimiento", accessor: (p) => p.fecha_nacimiento ? dayjs(p.fecha_nacimiento).format("DD/MM/YYYY") : "—" },
  {
    header: "Edad",
    accessor: (p) => {
      const edad = p.edad ?? calculateAge(p.fecha_nacimiento);
      return edad !== null && edad !== undefined ? `${edad} ${edad === 1 ? "año" : "años"}` : "—";
    },
  },
  { header: "Diagnóstico", accessor: (p) => p.diagnostico_nombre || "—" },
  { header: "Representante Legal", accessor: (p) => p.representante_nombre || "—" },
  { header: "Cédula Representante", accessor: (p) => p.representante?.cedula || "—" },
  { header: "Teléfono Contacto", accessor: (p) => p.representante?.telefono_1 || p.representante?.telefono_2 || "—" },
  { header: "Estado", accessor: (p) => p.estado },
];

export function PatientsView() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery] = useDebouncedValue(searchQuery, 300);
  const [importModalOpened, setImportModalOpened] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [filters, setFilters] = useState<PatientFilters>(initialFilters);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setPage(1);
  };

  const handleFiltersChange = (newFilters: PatientFilters) => {
    setFilters(newFilters);
    setPage(1);
  };

  const {
    pacientes,
    diagnosticos,
    loading,
    totalCount,
    totalPages,
    handleUpdateStatus,
    handleUpdatePaciente,
    fetchExportData,
    refetch,
  } = usePatients({
    page,
    pageSize,
    searchQuery: debouncedSearchQuery,
    filters,
  });

  const handleUpdateStatusWithFeedback = async (
    id: string,
    estado: Paciente["estado"],
  ) => {
    try {
      await handleUpdateStatus(id, estado);
      notifications.show({
        title: "Estado actualizado",
        message: `El estado del paciente cambió a "${estado}".`,
        color: "teal",
      });
    } catch (err) {
      notifications.show({
        title: "Error al actualizar estado",
        message: getErrorMessage(err, "No se pudo cambiar el estado del paciente."),
        color: "red",
      });
    }
  };

  const handleUpdatePacienteWithFeedback: typeof handleUpdatePaciente = async (
    pacienteId,
    pacienteData,
    representanteId,
    representanteData,
  ) => {
    await handleUpdatePaciente(
      pacienteId,
      pacienteData,
      representanteId,
      representanteData,
    );
    notifications.show({
      title: "Paciente actualizado",
      message: `Se guardaron los cambios de ${pacienteData.nombres} ${pacienteData.apellidos}.`,
      color: "teal",
    });
  };

  const handleExport = async (format: "excel" | "csv") => {
    try {
      setExporting(true);
      const dataToExport = await fetchExportData();
      if (dataToExport.length === 0) {
        notifications.show({
          title: "Sin datos para exportar",
          message: "No hay pacientes que coincidan con los filtros actuales.",
          color: "orange",
        });
        return;
      }
      const filename = `pacientes_anican_${dayjs().format("YYYY-MM-DD")}`;
      if (format === "excel") {
        await exportToExcel(dataToExport, patientExportColumns, filename, "Pacientes");
      } else {
        exportToCSV(dataToExport, patientExportColumns, filename);
      }
      notifications.show({
        title: "Exportación lista",
        message: `Se exportaron ${dataToExport.length} pacientes a ${format === "excel" ? "Excel" : "CSV"}.`,
        color: "teal",
      });
    } catch (err) {
      console.error("Error al exportar pacientes:", err);
      notifications.show({
        title: "Error al exportar",
        message: getErrorMessage(err, "No se pudo generar el archivo de pacientes."),
        color: "red",
      });
    } finally {
      setExporting(false);
    }
  };

  const filterConfigs: FilterConfig[] = useMemo(() => {
    const diagsOptions = [
      { value: "Todos", label: "Todos" },
      ...diagnosticos.map((d) => ({ value: d.id, label: d.nombre })),
    ];

    return [
      {
        key: "estado",
        label: "Estado",
        type: "select",
        icon: <IconCheck size={16} stroke={2} />,
        options: [
          { value: "Todos", label: "Todos" },
          { value: "Activo", label: "Activo" },
          { value: "Inactivo", label: "Inactivo" },
          { value: "Fallecido", label: "Fallecido" },
        ],
      },
      {
        key: "sexo",
        label: "Sexo",
        type: "select",
        icon: <GenderIcon />,
        options: [
          { value: "Todos", label: "Todos" },
          { value: "Masculino", label: "Masculino" },
          { value: "Femenino", label: "Femenino" },
        ],
      },
      {
        key: "diagnostico",
        label: "Diagnóstico",
        type: "select",
        icon: <IconStethoscope size={16} stroke={1.5} />,
        options: diagsOptions,
      },
      {
        key: "edad",
        label: "Edad",
        type: "number-range",
        defaultValue: { min: null, max: null },
      },
      {
        key: "nacimiento",
        label: "Nacimiento",
        type: "date-parts",
        icon: <IconCalendar size={16} stroke={1.5} />,
        defaultValue: { year: "Todos", month: "Todos", day: "Todos" },
      },
    ];
  }, [diagnosticos]);

  if (loading && pacientes.length === 0) {
    return (
      <Center style={{ height: "70vh" }}>
        <Stack align="center" gap="md">
          <Loader color="orange" size="xl" type="bars" />
          <Text size="sm" c="dimmed">
            Cargando información...
          </Text>
        </Stack>
      </Center>
    );
  }

  return (
    <Stack gap="xl" className="anican-fade-in">
      <Group justify="space-between" align="center" wrap="wrap" gap="md">
        <PageTitle
          title="Gestión de Pacientes"
          description="Consulta y administra los pacientes registrados en la fundación"
        />
        <Group gap="sm" wrap="wrap">
          <ExportButton
            onExport={handleExport}
            loading={exporting}
          />

          <Button
            variant="outline"
            color="orange"
            leftSection={<IconUpload size={16} />}
            onClick={() => setImportModalOpened(true)}
          >
            Importar Excel
          </Button>
          <Button
            leftSection={<IconUsers size={16} />}
            onClick={() => navigate("/registro")}
          >
            Nuevo Registro
          </Button>
        </Group>
      </Group>

      <Card withBorder radius="md" p="lg" shadow="xs">
        <div className="anican-toolbar-row" style={{ marginBottom: 20 }}>
          <div className="anican-toolbar-search">
            <SearchInput
              placeholder="Buscar por nombre, diagnóstico o representante"
              onSearchChange={handleSearchChange}
              style={{ width: "100%" }}
            />
          </div>
          <FilterBar
            configs={filterConfigs}
            values={filters}
            initialValues={initialFilters}
            onChange={handleFiltersChange}
          />
        </div>


        <PacienteTable
          pacientes={pacientes}
          diagnosticos={diagnosticos}
          onUpdateStatus={handleUpdateStatusWithFeedback}
          onUpdatePaciente={handleUpdatePacienteWithFeedback}
        />

        {totalPages > 1 && (
          <Group justify="space-between" mt="md" align="center">
            <Text size="xs" c="dimmed">
              Mostrando {pacientes.length} de {totalCount} pacientes registrados
            </Text>
            <Pagination
              total={totalPages}
              value={page}
              onChange={setPage}
              color="orange"
              size="sm"
              withEdges
            />
          </Group>
        )}
      </Card>

      <ImportModal
        opened={importModalOpened}
        onClose={() => setImportModalOpened(false)}
        onImportSuccess={refetch}
      />
    </Stack>
  );
}
