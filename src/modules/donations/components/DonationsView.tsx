import { useState, useMemo, type CSSProperties } from "react";
import { Stack, Card, Group, Tabs, Badge } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconCash,
  IconHeartHandshake,
  IconCheck,
  IconCalendar,
  IconFileText,
  IconUserCheck,
  IconBuildingBank,
} from "@tabler/icons-react";
import { ExportButton } from "../../../components/UI/ExportButton";
import { PageTitle } from "../../../components/UI/PageTitle";
import { useDonations } from "../hooks/useDonations";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { RecibidaModal } from "./RecibidaModal";
import { EntregadaModal } from "./EntregadaModal";
import { VerificarPendienteModal } from "./VerificarPendienteModal";
import { DonationsStatsSection } from "./DonationsStatsSection";
import { PendientesDonationsTab } from "./PendientesDonationsTab";
import { RecibidasDonationsTab } from "./RecibidasDonationsTab";
import { EntregadasDonationsTab } from "./EntregadasDonationsTab";
import { type FilterConfig } from "../../../components/UI/FilterSystem/types";
import {
  type RecibidasFilters,
  type EntregadasFilters,
  type PendientesFilters,
  type DonacionPendiente,
} from "../types";
import { exportToExcel, exportToCSV } from "../../../utils/exportUtils";
import { getErrorMessage } from "../../../utils/error";
import {
  entregadasExportColumns,
  recibidasExportColumns,
  type PeriodoDonationStats,
} from "../utils/donationsUtils";
import dayjs from "dayjs";

const initialFiltersRecibidas: RecibidasFilters = {
  ayuda: "Todos",
  fechaRango: [null, null],
};

const initialFiltersEntregadas: EntregadasFilters = {
  tipoBeneficiario: "Todos",
  fechaRango: [null, null],
  ayuda: "Todos",
  conSoporte: "Todos",
};

const initialFiltersPendientes: PendientesFilters = {
  estado: "Pendiente",
  fechaRango: [null, null],
};

const filterConfigsPendientes: FilterConfig[] = [
  {
    key: "estado",
    label: "Estado",
    type: "select",
    options: [
      { label: "Todos los Estados", value: "Todos" },
      { label: "Pendientes por Verificar", value: "Pendiente" },
      { label: "Aprobadas", value: "Aprobado" },
      { label: "Rechazadas", value: "Rechazado" },
    ],
  },
  {
    key: "fechaRango",
    label: "Rango de Fecha",
    type: "date-range",
  },
];

function getDonationTabStyle(isActive: boolean): CSSProperties {
  return {
    fontWeight: isActive ? 700 : 500,
    fontSize: "14px",
    padding: "10px 20px",
    backgroundColor: isActive ? "var(--anican-naranja-light)" : "transparent",
    color: isActive ? "var(--anican-naranja-text)" : "var(--anican-text-dimmed)",
    borderBottom: isActive
      ? "3px solid var(--anican-naranja)"
      : "3px solid transparent",
    borderRadius: "8px 8px 0 0",
    transition: "background-color 0.15s ease, color 0.15s ease",
    marginBottom: "-2px",
  };
}

export function DonationsView() {
  const { canManageDonations, canViewPendingDonations } = usePermissions();
  const [pageRecibidas, setPageRecibidas] = useState(1);
  const [pageEntregadas, setPageEntregadas] = useState(1);
  const [pagePendientes, setPagePendientes] = useState(1);
  const pageSize = 10;

  const [searchRecibidas, setSearchRecibidas] = useState("");
  const [searchEntregadas, setSearchEntregadas] = useState("");
  const [searchPendientes, setSearchPendientes] = useState("");
  const [debouncedSearchRecibidas] = useDebouncedValue(searchRecibidas, 300);
  const [debouncedSearchEntregadas] = useDebouncedValue(searchEntregadas, 300);
  const [debouncedSearchPendientes] = useDebouncedValue(searchPendientes, 300);

  const [filtersRecibidas, setFiltersRecibidas] = useState<RecibidasFilters>(
    initialFiltersRecibidas,
  );
  const [filtersEntregadas, setFiltersEntregadas] = useState<EntregadasFilters>(
    initialFiltersEntregadas,
  );
  const [filtersPendientes, setFiltersPendientes] = useState<PendientesFilters>(
    initialFiltersPendientes,
  );

  const [selectedPendiente, setSelectedPendiente] =
    useState<DonacionPendiente | null>(null);
  const [modalVerificarOpened, setModalVerificarOpened] = useState(false);
  const [exportingRecibidas, setExportingRecibidas] = useState(false);
  const [exportingEntregadas, setExportingEntregadas] = useState(false);
  const [activeTab, setActiveTab] = useState<string | null>("recibidas");
  const [recibidaModalOpened, setRecibidaModalOpened] = useState(false);
  const [entregadaModalOpened, setEntregadaModalOpened] = useState(false);
  const [periodoStats, setPeriodoStats] = useState<PeriodoDonationStats>("mes");

  const resolvedActiveTab =
    !canViewPendingDonations && activeTab === "pendientes"
      ? "recibidas"
      : activeTab;

  const {
    recibidas,
    entregadas,
    pendientes,
    pendingBadgeCount,
    totalCountPendientes,
    totalPagesPendientes,
    ayudas,
    loading,
    totalCountRecibidas,
    totalPagesRecibidas,
    totalCountEntregadas,
    totalPagesEntregadas,
    stats,
    handleSaveRecibida,
    handleSaveEntregada,
    handleAprobarPendiente,
    handleRechazarPendiente,
    handleEditarPendiente,
    destinosDonacion,
    fetchExportRecibidas,
    fetchExportEntregadas,
  } = useDonations({
    pageRecibidas,
    pageEntregadas,
    pagePendientes,
    pageSize,
    searchRecibidas: debouncedSearchRecibidas,
    searchEntregadas: debouncedSearchEntregadas,
    searchPendientes: debouncedSearchPendientes,
    filtersRecibidas,
    filtersEntregadas,
    filtersPendientes,
  });

  const handleSaveRecibidaWithFeedback: typeof handleSaveRecibida = async (
    ...args
  ) => {
    await handleSaveRecibida(...args);
    notifications.show({
      title: "Ingreso registrado",
      message: "La donación recibida se registró correctamente.",
      color: "teal",
    });
  };

  const handleSaveEntregadaWithFeedback: typeof handleSaveEntregada = async (
    ...args
  ) => {
    await handleSaveEntregada(...args);
    notifications.show({
      title: "Entrega registrada",
      message: "La ayuda entregada se registró correctamente.",
      color: "teal",
    });
  };

  const handleAprobarPendienteWithFeedback: typeof handleAprobarPendiente =
    async (id) => {
      await handleAprobarPendiente(id);
      notifications.show({
        title: "Donación aprobada",
        message: "La donación web fue aprobada e ingresada.",
        color: "teal",
      });
    };

  const handleRechazarPendienteWithFeedback: typeof handleRechazarPendiente =
    async (id, motivo) => {
      await handleRechazarPendiente(id, motivo);
      notifications.show({
        title: "Donación rechazada",
        message: "La donación pendiente fue marcada como rechazada.",
        color: "orange",
      });
    };

  const handleEditarPendienteWithFeedback: typeof handleEditarPendiente = async (
    id,
    edicion,
  ) => {
    await handleEditarPendiente(id, edicion);
    notifications.show({
      title: "Donación actualizada",
      message: "Se guardaron los cambios de la donación pendiente.",
      color: "teal",
    });
  };

  const handleExportRecibidas = async (format: "excel" | "csv") => {
    try {
      setExportingRecibidas(true);
      const dataToExport = await fetchExportRecibidas();
      if (dataToExport.length === 0) {
        notifications.show({
          title: "Sin datos para exportar",
          message: "No hay ingresos que coincidan con los filtros actuales.",
          color: "orange",
        });
        return;
      }
      const filename = `donaciones_recibidas_${dayjs().format("YYYY-MM-DD")}`;
      if (format === "excel") {
        await exportToExcel(
          dataToExport,
          recibidasExportColumns,
          filename,
          "Ingresos",
        );
      } else {
        exportToCSV(dataToExport, recibidasExportColumns, filename);
      }
      notifications.show({
        title: "Exportación lista",
        message: `Se exportaron ${dataToExport.length} ingresos a ${format === "excel" ? "Excel" : "CSV"}.`,
        color: "teal",
      });
    } catch (err) {
      console.error("Error al exportar donaciones recibidas:", err);
      notifications.show({
        title: "Error al exportar",
        message: getErrorMessage(err, "No se pudo exportar los ingresos."),
        color: "red",
      });
    } finally {
      setExportingRecibidas(false);
    }
  };

  const handleExportEntregadas = async (format: "excel" | "csv") => {
    try {
      setExportingEntregadas(true);
      const dataToExport = await fetchExportEntregadas();
      if (dataToExport.length === 0) {
        notifications.show({
          title: "Sin datos para exportar",
          message: "No hay egresos que coincidan con los filtros actuales.",
          color: "orange",
        });
        return;
      }
      const filename = `ayudas_entregadas_${dayjs().format("YYYY-MM-DD")}`;
      if (format === "excel") {
        await exportToExcel(
          dataToExport,
          entregadasExportColumns,
          filename,
          "Egresos",
        );
      } else {
        exportToCSV(dataToExport, entregadasExportColumns, filename);
      }
      notifications.show({
        title: "Exportación lista",
        message: `Se exportaron ${dataToExport.length} entregas a ${format === "excel" ? "Excel" : "CSV"}.`,
        color: "teal",
      });
    } catch (err) {
      console.error("Error al exportar ayudas entregadas:", err);
      notifications.show({
        title: "Error al exportar",
        message: getErrorMessage(err, "No se pudo exportar las entregas."),
        color: "red",
      });
    } finally {
      setExportingEntregadas(false);
    }
  };

  const filterConfigsRecibidas: FilterConfig[] = useMemo(() => {
    const ayudasOptions = [
      { value: "Todos", label: "Todos" },
      ...ayudas.map((a) => ({ value: a.id, label: a.nombre_articulo })),
    ];
    return [
      {
        key: "ayuda",
        label: "Artículo/Donativo",
        type: "select",
        icon: <IconCheck size={16} />,
        options: ayudasOptions,
      },
      {
        key: "fechaRango",
        label: "Rango de Fecha",
        type: "date-range",
        icon: <IconCalendar size={16} />,
        placeholder: "Seleccionar fechas",
      },
    ];
  }, [ayudas]);

  const filterConfigsEntregadas: FilterConfig[] = useMemo(() => {
    const ayudasOptions = [
      { value: "Todos", label: "Todos" },
      ...ayudas.map((a) => ({ value: a.id, label: a.nombre_articulo })),
    ];
    return [
      {
        key: "tipoBeneficiario",
        label: "Beneficiario",
        type: "select",
        icon: <IconUserCheck size={16} />,
        options: [
          { value: "Todos", label: "Todos" },
          { value: "Paciente", label: "Paciente Fundación" },
          { value: "Externo", label: "Beneficiario Externo" },
        ],
      },
      {
        key: "ayuda",
        label: "Artículo/Ayuda",
        type: "select",
        icon: <IconCheck size={16} />,
        options: ayudasOptions,
      },
      {
        key: "conSoporte",
        label: "Soporte",
        type: "select",
        icon: <IconFileText size={16} />,
        options: [
          { value: "Todos", label: "Todos" },
          { value: "Con Soporte", label: "Con Soporte" },
          { value: "Sin Soporte", label: "Sin Soporte" },
        ],
      },
      {
        key: "fechaRango",
        label: "Rango de Fecha",
        type: "date-range",
        icon: <IconCalendar size={16} />,
        placeholder: "Seleccionar fechas",
      },
    ];
  }, [ayudas]);

  const calcDonationStats = stats.porPeriodo[periodoStats];

  return (
    <Stack gap="xl" className="anican-fade-in">
      <Group justify="space-between" align="center" wrap="wrap" gap="md">
        <PageTitle
          title="Registro de Donaciones"
          description="Visualiza y administra los aportes recibidos e insumos entregados por la Fundación Anican"
        />
        {resolvedActiveTab !== "pendientes" && (
          <ExportButton
            onExport={
              resolvedActiveTab === "recibidas"
                ? handleExportRecibidas
                : handleExportEntregadas
            }
            loading={exportingRecibidas || exportingEntregadas}
            label={`Exportar ${resolvedActiveTab === "recibidas" ? "Ingresos" : "Egresos"}`}
          />
        )}
      </Group>

      <DonationsStatsSection
        periodoStats={periodoStats}
        onChangePeriodo={setPeriodoStats}
        totalEntregadoMonetario={calcDonationStats.entregadoMonetario}
        totalRecibidoMonetario={calcDonationStats.recibidoMonetario}
        totalEntregadasCount={calcDonationStats.entregadasCount}
        canManageDonations={canManageDonations}
        onOpenRecibida={() => setRecibidaModalOpened(true)}
        onOpenEntregada={() => setEntregadaModalOpened(true)}
      />

      <Card withBorder radius="md" p="lg" shadow="xs">
        <Tabs value={resolvedActiveTab} onChange={setActiveTab} color="orange">
          <Tabs.List
            mb="md"
            style={{
              borderBottom: "2px solid var(--anican-border)",
              gap: "12px",
            }}
          >
            {canViewPendingDonations && (
              <Tabs.Tab
                value="pendientes"
                leftSection={<IconBuildingBank size={18} />}
                rightSection={
                  pendingBadgeCount > 0 ? (
                    <Badge color="red" size="xs" circle>
                      {pendingBadgeCount}
                    </Badge>
                  ) : null
                }
                style={getDonationTabStyle(resolvedActiveTab === "pendientes")}
              >
                Pendientes (Landing Web)
              </Tabs.Tab>
            )}

            <Tabs.Tab
              value="recibidas"
              leftSection={<IconHeartHandshake size={18} />}
              style={getDonationTabStyle(resolvedActiveTab === "recibidas")}
            >
              Ingresos (Donaciones Recibidas) ({stats.totalRecibidasCount})
            </Tabs.Tab>

            <Tabs.Tab
              value="entregadas"
              leftSection={<IconCash size={18} />}
              style={getDonationTabStyle(resolvedActiveTab === "entregadas")}
            >
              Egresos (Ayudas Entregadas) ({stats.totalEntregadasCount})
            </Tabs.Tab>
          </Tabs.List>

          {canViewPendingDonations && (
            <Tabs.Panel value="pendientes">
              <PendientesDonationsTab
                pendientes={pendientes}
                loading={loading}
                page={pagePendientes}
                totalPages={totalPagesPendientes}
                totalCount={totalCountPendientes}
                filters={filtersPendientes}
                initialFilters={initialFiltersPendientes}
                filterConfigs={filterConfigsPendientes}
                onSearchChange={(val) => {
                  setSearchPendientes(val);
                  setPagePendientes(1);
                }}
                onFiltersChange={(newFilters) => {
                  setFiltersPendientes(newFilters);
                  setPagePendientes(1);
                }}
                onPageChange={setPagePendientes}
                onSelectPendiente={(donacion) => {
                  setSelectedPendiente(donacion);
                  setModalVerificarOpened(true);
                }}
              />
            </Tabs.Panel>
          )}

          <Tabs.Panel value="recibidas">
            <RecibidasDonationsTab
              recibidas={recibidas}
              loading={loading}
              page={pageRecibidas}
              totalPages={totalPagesRecibidas}
              totalCount={totalCountRecibidas}
              filters={filtersRecibidas}
              initialFilters={initialFiltersRecibidas}
              filterConfigs={filterConfigsRecibidas}
              onSearchChange={(val) => {
                setSearchRecibidas(val);
                setPageRecibidas(1);
              }}
              onFiltersChange={(newFilters) => {
                setFiltersRecibidas(newFilters);
                setPageRecibidas(1);
              }}
              onPageChange={setPageRecibidas}
            />
          </Tabs.Panel>

          <Tabs.Panel value="entregadas">
            <EntregadasDonationsTab
              entregadas={entregadas}
              loading={loading}
              page={pageEntregadas}
              totalPages={totalPagesEntregadas}
              totalCount={totalCountEntregadas}
              filters={filtersEntregadas}
              initialFilters={initialFiltersEntregadas}
              filterConfigs={filterConfigsEntregadas}
              onSearchChange={(val) => {
                setSearchEntregadas(val);
                setPageEntregadas(1);
              }}
              onFiltersChange={(newFilters) => {
                setFiltersEntregadas(newFilters);
                setPageEntregadas(1);
              }}
              onPageChange={setPageEntregadas}
            />
          </Tabs.Panel>
        </Tabs>
      </Card>

      {canManageDonations && (
        <>
          <RecibidaModal
            opened={recibidaModalOpened}
            onClose={() => setRecibidaModalOpened(false)}
            onSave={handleSaveRecibidaWithFeedback}
          />

          <EntregadaModal
            opened={entregadaModalOpened}
            onClose={() => setEntregadaModalOpened(false)}
            onSave={handleSaveEntregadaWithFeedback}
          />
        </>
      )}

      {canViewPendingDonations && (
        <VerificarPendienteModal
          key={selectedPendiente?.id ?? "sin-seleccion"}
          opened={modalVerificarOpened}
          onClose={() => {
            setModalVerificarOpened(false);
            setSelectedPendiente(null);
          }}
          donacion={selectedPendiente}
          onAprobar={handleAprobarPendienteWithFeedback}
          onRechazar={handleRechazarPendienteWithFeedback}
          onEditar={handleEditarPendienteWithFeedback}
          destinos={destinosDonacion}
        />
      )}
    </Stack>
  );
}
