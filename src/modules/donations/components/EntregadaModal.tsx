import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Modal,
  Radio,
  Select,
  TextInput,
  NumberInput,
  Textarea,
  Switch,
  Stack,
  Alert,
  Group,
  Divider,
  Text,
  Grid,
  Card,
} from "@mantine/core";
import { DateInput } from "@mantine/dates";
import { useDebouncedValue } from "@mantine/hooks";
import { IconAlertCircle } from "@tabler/icons-react";
import { Button } from "../../../components/UI/Button";
import { supabase } from "../../../config/supabase";
import { normalizeDateInput, formatLocalDate } from "../../../utils/date";
import { formatUsd } from "../../../utils/currency";
import { getErrorMessage } from "../../../utils/error";
import { COP_FALLBACK, useRates, VES_FALLBACK } from "../hooks/useRates";

interface EntregadaModalProps {
  opened: boolean;
  onClose: () => void;
  onSave: (
    fecha: string,
    idPaciente: string | null,
    beneficiarioExterno: string | null,
    idAyuda: string,
    cantidad: number,
    montoEquivalente: number,
    conSoporte: boolean,
    observaciones: string,
    moneda: string,
    montoOriginal: number,
    tasaCambio: number,
  ) => Promise<void>;
}

interface PacienteSelectOption {
  id: string;
  nombres: string;
  apellidos: string;
}

interface AyudaSelectOption {
  id: string;
  nombre_articulo: string;
  categoria: string;
}

function EntregadaForm({
  onClose,
  onSave,
}: Omit<EntregadaModalProps, "opened">) {
  const { rates } = useRates();
  const [fecha, setFecha] = useState<Date | null>(() => new Date());
  const [destinatarioTipo, setDestinatarioTipo] = useState<string>("paciente");
  const [idPaciente, setIdPaciente] = useState<string | null>(null);
  const [pacienteSearch, setPacienteSearch] = useState("");
  const [debouncedPacienteSearch] = useDebouncedValue(pacienteSearch, 250);
  const [selectedPacienteOption, setSelectedPacienteOption] = useState<{
    value: string;
    label: string;
  } | null>(null);
  const [beneficiarioExterno, setBeneficiarioExterno] = useState("");
  const [idAyuda, setIdAyuda] = useState<string | null>(null);
  const [cantidad, setCantidad] = useState<number | string>(1);
  const [conSoporte, setConSoporte] = useState(false);
  const [observaciones, setObservaciones] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Multimoneda y Valoración
  const [esMonetario, setEsMonetario] = useState(true);
  const [moneda, setMoneda] = useState<string | null>("USD");
  const [montoOriginal, setMontoOriginal] = useState<number | string>(0);

  const { data: pacientes = [], isFetching: loadingPacientes } = useQuery({
    queryKey: ["pacientes", "select-search", debouncedPacienteSearch],
    queryFn: async () => {
      const trimmed = debouncedPacienteSearch.trim();
      let query = supabase
        .from("pacientes")
        .select("id, nombres, apellidos")
        .order("apellidos", { ascending: true })
        .limit(50);

      if (trimmed) {
        const tokens = trimmed.split(/\s+/).filter(Boolean);
        const firstToken = tokens[0].replace(/[,()]/g, "");
        if (firstToken) {
          query = query.or(
            `nombres.ilike.%${firstToken}%,apellidos.ilike.%${firstToken}%`,
          );
        }
        const { data, error: fetchErr } = await query;
        if (fetchErr) throw fetchErr;
        const list = (data || []) as PacienteSelectOption[];
        if (tokens.length <= 1) return list;
        const lowerTokens = tokens.map((t) => t.toLowerCase());
        return list.filter((p) => {
          const fullName = `${p.nombres} ${p.apellidos}`.toLowerCase();
          return lowerTokens.every((tok) => fullName.includes(tok));
        });
      }

      const { data, error: fetchErr } = await query;
      if (fetchErr) throw fetchErr;
      return (data || []) as PacienteSelectOption[];
    },
  });

  const { data: catalogoAyudas = [] } = useQuery({
    queryKey: ["catalogo_ayudas"],
    queryFn: async () => {
      const { data, error: fetchErr } = await supabase
        .from("catalogo_ayudas")
        .select("id, nombre_articulo, categoria")
        .order("nombre_articulo", { ascending: true });
      if (fetchErr) throw fetchErr;
      return (data || []) as AyudaSelectOption[];
    },
    staleTime: 1000 * 60 * 10,
  });

  // Tasa derivada directamente de la moneda seleccionada y las tasas del día
  const tasaCambio =
    moneda === "VES"
      ? rates?.tasa_ves || VES_FALLBACK
      : moneda === "COP"
        ? rates?.tasa_cop || COP_FALLBACK
        : 1;

  const handleAyudaChange = (value: string | null) => {
    setIdAyuda(value);
    if (value) {
      const selected = catalogoAyudas.find((a) => a.id === value);
      if (selected) {
        setEsMonetario(selected.categoria === "Económico");
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fecha) {
      setError("La fecha es requerida");
      return;
    }
    if (destinatarioTipo === "paciente" && !idPaciente) {
      setError("Debes seleccionar un paciente registrado");
      return;
    }
    if (destinatarioTipo === "externo" && !beneficiarioExterno.trim()) {
      setError("El nombre del beneficiario externo es requerido");
      return;
    }
    if (!idAyuda) {
      setError("Debes seleccionar un artículo del catálogo de ayudas");
      return;
    }

    const cantNum = Number(cantidad);
    if (isNaN(cantNum) || cantNum <= 0) {
      setError("La cantidad debe ser mayor que 0");
      return;
    }

    let finalMontoOriginal = 0;
    let finalTasaCambio = 1;
    let finalMontoEquivalente = 0;

    if (esMonetario) {
      const origNum = Number(montoOriginal);
      if (isNaN(origNum) || origNum < 0) {
        setError("El monto original no puede ser menor que 0");
        return;
      }

      const tasaNum = Number(tasaCambio);
      if (isNaN(tasaNum) || tasaNum <= 0) {
        setError("La tasa de cambio debe ser mayor que 0");
        return;
      }

      finalMontoOriginal = origNum;
      finalTasaCambio = tasaNum;
      finalMontoEquivalente = origNum / tasaNum;
    }

    setLoading(true);
    setError(null);
    try {
      const normalizedDate = normalizeDateInput(fecha);
      if (!normalizedDate) {
        setError("La fecha ingresada no es válida");
        return;
      }
      const fechaString = formatLocalDate(normalizedDate);

      await onSave(
        fechaString,
        destinatarioTipo === "paciente" ? idPaciente : null,
        destinatarioTipo === "externo" ? beneficiarioExterno : null,
        idAyuda,
        cantNum,
        finalMontoEquivalente,
        conSoporte,
        observaciones,
        esMonetario ? moneda || "USD" : "USD",
        finalMontoOriginal,
        finalTasaCambio,
      );
      onClose();
    } catch (err: unknown) {
      console.error(err);
      setError(
        getErrorMessage(err, "Error al registrar la entrega. Intenta de nuevo."),
      );
    } finally {
      setLoading(false);
    }
  };

  const pacienteOptions = useMemo(() => {
    const mapped = pacientes.map((p) => ({
      value: p.id,
      label: `${p.nombres} ${p.apellidos}`,
    }));
    if (
      selectedPacienteOption &&
      !mapped.some((opt) => opt.value === selectedPacienteOption.value)
    ) {
      return [selectedPacienteOption, ...mapped];
    }
    return mapped;
  }, [pacientes, selectedPacienteOption]);

  const ayudaOptions = catalogoAyudas.map((a) => ({
    value: a.id,
    label: `[${a.categoria}] ${a.nombre_articulo}`,
  }));

  const numOrig = Number(montoOriginal) || 0;
  const equivalenciaUsdCalculada = numOrig / tasaCambio;

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        {error && (
          <Alert
            icon={<IconAlertCircle size={16} />}
            color="red"
            variant="light"
          >
            {error}
          </Alert>
        )}

        <Grid>
          {/* Columna Izquierda: Destinatario y Datos de Entrega */}
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Stack gap="sm">
              <Text fw={700} size="sm" c="orange">
                1. Destinatario & Artículo
              </Text>

              <DateInput
                label="Fecha de la Entrega"
                placeholder="Seleccionar fecha"
                required
                value={fecha}
                onChange={(val) => setFecha(normalizeDateInput(val))}
                maxDate={new Date()}
                valueFormat="DD/MM/YYYY"
                styles={{
                  label: {
                    fontWeight: 600,
                    color: "var(--anican-azul-oscuro)",
                    marginBottom: 4,
                  },
                  input: { borderRadius: 8 },
                }}
              />

              <Radio.Group
                label="Destinatario de la Ayuda"
                required
                value={destinatarioTipo}
                onChange={(value) => setDestinatarioTipo(value)}
                styles={{
                  label: {
                    fontWeight: 600,
                    color: "var(--anican-azul-oscuro)",
                    marginBottom: 8,
                  },
                }}
              >
                <Group gap="md">
                  <Radio value="paciente" label="Paciente" />
                  <Radio value="externo" label="Beneficiario Externo" />
                </Group>
              </Radio.Group>

              {destinatarioTipo === "paciente" ? (
                <Select
                  label="Paciente Beneficiario"
                  placeholder="Buscar paciente por nombre o apellido…"
                  required
                  searchable
                  clearable
                  data={pacienteOptions}
                  value={idPaciente}
                  searchValue={pacienteSearch}
                  onSearchChange={setPacienteSearch}
                  filter={({ options }) => options}
                  nothingFoundMessage={
                    loadingPacientes
                      ? "Buscando pacientes…"
                      : "No se encontraron pacientes"
                  }
                  onChange={(value) => {
                    setIdPaciente(value);
                    if (!value) {
                      setSelectedPacienteOption(null);
                      return;
                    }
                    const found = pacienteOptions.find(
                      (opt) => opt.value === value,
                    );
                    if (found) setSelectedPacienteOption(found);
                  }}
                  styles={{
                    label: {
                      fontWeight: 600,
                      color: "var(--anican-azul-oscuro)",
                      marginBottom: 4,
                    },
                    input: { borderRadius: 8 },
                  }}
                />
              ) : (
                <TextInput
                  label="Nombre del Beneficiario Externo"
                  placeholder="Ej. Hospital J.M. de los Ríos"
                  required
                  value={beneficiarioExterno}
                  onChange={(e) => setBeneficiarioExterno(e.target.value)}
                  styles={{
                    label: {
                      fontWeight: 600,
                      color: "var(--anican-azul-oscuro)",
                      marginBottom: 4,
                    },
                    input: { borderRadius: 8 },
                  }}
                />
              )}

              <Select
                label="Artículo / Ayuda del Catálogo"
                placeholder="Seleccionar artículo"
                required
                searchable
                data={ayudaOptions}
                value={idAyuda}
                onChange={handleAyudaChange}
                styles={{
                  label: {
                    fontWeight: 600,
                    color: "var(--anican-azul-oscuro)",
                    marginBottom: 4,
                  },
                  input: { borderRadius: 8 },
                }}
              />

              <TextInput
                label="Cantidad / Unidades a Entregar"
                type="number"
                required
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                styles={{
                  label: {
                    fontWeight: 600,
                    color: "var(--anican-azul-oscuro)",
                    marginBottom: 4,
                  },
                  input: { borderRadius: 8 },
                }}
              />
            </Stack>
          </Grid.Col>

          {/* Columna Derecha: Valoración Financiera, Soporte y Notas */}
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Stack gap="sm">
              <Text fw={700} size="sm" c="orange">
                2. Valoración & Soporte
              </Text>

              <Card withBorder radius="md" p="sm" bg="var(--anican-bg-card)">
                <Stack gap="xs">
                  <Switch
                    label="¿Registrar valoración financiera?"
                    checked={esMonetario}
                    onChange={(e) => setEsMonetario(e.currentTarget.checked)}
                    styles={{
                      label: {
                        fontWeight: 600,
                        color: "var(--anican-azul-oscuro)",
                        fontSize: "13px",
                      },
                    }}
                  />

                  {esMonetario && (
                    <>
                      <Group grow gap="xs">
                        <NumberInput
                          label="Monto Entregado"
                          placeholder="Ej. 100"
                          required
                          min={0}
                          decimalScale={2}
                          value={montoOriginal}
                          onChange={(value) => setMontoOriginal(value)}
                          styles={{
                            label: {
                              fontWeight: 600,
                              color: "var(--anican-azul-oscuro)",
                              marginBottom: 4,
                            },
                            input: { borderRadius: 8 },
                          }}
                        />

                        <Select
                          label="Moneda"
                          required
                          data={[
                            { value: "USD", label: "Dólares (USD)" },
                            { value: "VES", label: "Bolívares (VES)" },
                            { value: "COP", label: "Pesos (COP)" },
                          ]}
                          value={moneda}
                          onChange={(value) => setMoneda(value)}
                          styles={{
                            label: {
                              fontWeight: 600,
                              color: "var(--anican-azul-oscuro)",
                              marginBottom: 4,
                            },
                            input: { borderRadius: 8 },
                          }}
                        />
                      </Group>

                      {moneda !== "USD" ? (
                        <TextInput
                          label="Tasa de Cambio Aplicada"
                          value={`1 USD = ${tasaCambio.toFixed(4)} ${moneda}`}
                          readOnly
                          styles={{
                            label: {
                              fontWeight: 600,
                              color: "var(--anican-azul-oscuro)",
                              marginBottom: 4,
                            },
                            input: {
                              borderRadius: 8,
                              backgroundColor: "var(--anican-bg)",
                              fontWeight: 600,
                            },
                          }}
                        />
                      ) : (
                        <TextInput
                          label="Valor Contable (USD)"
                          value={`$ ${numOrig.toFixed(2)} USD`}
                          readOnly
                          styles={{
                            label: {
                              fontWeight: 600,
                              color: "var(--anican-azul-oscuro)",
                              marginBottom: 4,
                            },
                            input: {
                              borderRadius: 8,
                              backgroundColor: "var(--anican-bg)",
                            },
                          }}
                        />
                      )}

                      {moneda !== "USD" && (
                        <Text size="xs" c="dimmed" fw={600} ta="right">
                          Equivalente contable:{" "}
                          <strong
                            style={{
                              color: "var(--anican-naranja-text)",
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {formatUsd(equivalenciaUsdCalculada, { withCode: true })}
                          </strong>
                        </Text>
                      )}
                    </>
                  )}

                  <Divider my={4} />

                  <Switch
                    label="¿Cuenta con soporte físico? (Factura/recibo)"
                    checked={conSoporte}
                    onChange={(e) => setConSoporte(e.currentTarget.checked)}
                    styles={{
                      label: {
                        fontWeight: 600,
                        color: "var(--anican-azul-oscuro)",
                        fontSize: "12px",
                      },
                    }}
                  />
                </Stack>
              </Card>

              <Textarea
                label="Observaciones"
                placeholder="Aclaratorias, dosificación, número de factura..."
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                minRows={3}
                styles={{
                  label: {
                    fontWeight: 600,
                    color: "var(--anican-azul-oscuro)",
                    marginBottom: 4,
                  },
                  input: { borderRadius: 8 },
                }}
              />
            </Stack>
          </Grid.Col>
        </Grid>

        <Divider my="xs" />

        <Group justify="flex-end">
          <Button
            variant="outline"
            color="gray"
            onClick={onClose}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button type="submit" color="orange" loading={loading}>
            Registrar Egreso
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

export function EntregadaModal({
  opened,
  onClose,
  onSave,
}: EntregadaModalProps) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="Registrar Donación Entregada (Egreso)"
      centered
      size="xl"
      radius="md"
      styles={{
        title: {
          fontWeight: 700,
          color: "var(--anican-azul-oscuro)",
        },
      }}
    >
      {opened && <EntregadaForm onClose={onClose} onSave={onSave} />}
    </Modal>
  );
}
