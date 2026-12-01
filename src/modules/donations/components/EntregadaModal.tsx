import React, { useEffect, useState } from "react";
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
import { IconAlertCircle } from "@tabler/icons-react";
import { Button } from "../../../components/UI/Button";
import { supabase } from "../../../config/supabase";
import { normalizeDateInput, formatLocalDate } from "../../../utils/date";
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

export function EntregadaModal({
  opened,
  onClose,
  onSave,
}: EntregadaModalProps) {
  const { rates, fetchTodayRates } = useRates();
  const [fecha, setFecha] = useState<Date | null>(new Date());
  const [destinatarioTipo, setDestinatarioTipo] = useState<string>("paciente");
  const [idPaciente, setIdPaciente] = useState<string | null>(null);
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
  const [tasaCambio, setTasaCambio] = useState<number | string>(1);

  // Listas para los Selects
  const [pacientes, setPacientes] = useState<PacienteSelectOption[]>([]);
  const [catalogoAyudas, setCatalogoAyudas] = useState<AyudaSelectOption[]>([]);

  useEffect(() => {
    if (opened) {
      setFecha(new Date());
      setDestinatarioTipo("paciente");
      setIdPaciente(null);
      setBeneficiarioExterno("");
      setIdAyuda(null);
      setCantidad(1);
      setMontoOriginal(0);
      setTasaCambio(1);
      setMoneda("USD");
      setEsMonetario(true);
      setConSoporte(false);
      setObservaciones("");
      setError(null);

      // Cargar Catálogos relacionales al abrir
      const loadRelations = async () => {
        try {
          // 1. Pacientes (últimos 5 añadidos)
          const { data: pacData } = await supabase
            .from("pacientes")
            .select("id, nombres, apellidos")
            .order("created_at", { ascending: false })
            .limit(5);

          setPacientes(pacData || []);

          // 2. Ayudas
          const { data: ayuData } = await supabase
            .from("catalogo_ayudas")
            .select("id, nombre_articulo, categoria")
            .order("nombre_articulo", { ascending: true });

          setCatalogoAyudas(ayuData || []);
        } catch (err) {
          console.error("Error al cargar relaciones en el modal:", err);
        }
      };

      void loadRelations();
      void fetchTodayRates();
    }
  }, [opened]);

  // Sincronizar tasa de cambio según la moneda elegida
  useEffect(() => {
    if (moneda === "USD") {
      setTasaCambio(1);
    } else if (moneda === "VES") {
      setTasaCambio(rates?.tasa_ves || VES_FALLBACK);
    } else if (moneda === "COP") {
      setTasaCambio(rates?.tasa_cop || COP_FALLBACK);
    }
  }, [moneda, rates]);

  // Auto-gestión del switch de valoración según la categoría de la ayuda seleccionada
  useEffect(() => {
    if (idAyuda) {
      const selected = catalogoAyudas.find((a) => a.id === idAyuda);
      if (selected) {
        if (selected.categoria === "Económico") {
          setEsMonetario(true);
        } else {
          setEsMonetario(false);
        }
      }
    }
  }, [idAyuda, catalogoAyudas]);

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
      // Normalizar fecha local para evitar desfases de huso horario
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
        finalMontoEquivalente, // Guardamos el equivalente contable en USD
        conSoporte,
        observaciones,
        esMonetario ? moneda || "USD" : "USD",
        finalMontoOriginal,
        finalTasaCambio,
      );
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(
        err.message || "Error al registrar la entrega. Intenta de nuevo.",
      );
    } finally {
      setLoading(false);
    }
  };

  const pacienteOptions = pacientes.map((p) => ({
    value: p.id,
    label: `${p.nombres} ${p.apellidos}`,
  }));

  const ayudaOptions = catalogoAyudas.map((a) => ({
    value: a.id,
    label: `[${a.categoria}] ${a.nombre_articulo}`,
  }));

  // Calcular equivalencia en USD para previsualización en vivo
  const numOrig = Number(montoOriginal) || 0;
  const numTasa = Number(tasaCambio) || 1;
  const equivalenciaUsdCalculada = numOrig / numTasa;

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
                  onChange={(val: any) => setFecha(val)}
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
                    placeholder="Buscar paciente..."
                    required
                    searchable
                    data={pacienteOptions}
                    value={idPaciente}
                    onChange={(value) => setIdPaciente(value)}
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
                  onChange={(value) => setIdAyuda(value)}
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

                <Card
                  withBorder
                  radius="md"
                  p="sm"
                  bg="var(--anican-bg-card, #f8f9fa)"
                >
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
                            value={`1 USD = ${Number(tasaCambio).toFixed(4)} ${moneda}`}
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
                            <strong style={{ color: "#e87319" }}>
                              ${" "}
                              {equivalenciaUsdCalculada.toLocaleString(
                                "es-ES",
                                {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                },
                              )}{" "}
                              USD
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
    </Modal>
  );
}
