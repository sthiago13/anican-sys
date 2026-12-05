import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Modal,
  TextInput,
  Select,
  Textarea,
  Stack,
  Alert,
  Group,
  Switch,
  NumberInput,
  Text,
  Divider,
  Grid,
  Card,
} from "@mantine/core";
import { DateInput } from "@mantine/dates";
import { IconAlertCircle } from "@tabler/icons-react";
import { Button } from "../../../components/UI/Button";
import { supabase } from "../../../config/supabase";
import { normalizeDateInput, formatLocalDate } from "../../../utils/date";
import { formatUsd } from "../../../utils/currency";
import { getErrorMessage } from "../../../utils/error";
import { COP_FALLBACK, useRates, VES_FALLBACK } from "../hooks/useRates";

interface RecibidaModalProps {
  opened: boolean;
  onClose: () => void;
  onSave: (
    fecha: string,
    entidadDonante: string,
    montoOCantidad: string,
    observaciones: string,
    moneda: string,
    montoOriginal: number | null,
    tasaCambio: number | null,
    montoEquivalenteUsd: number | null,
    idAyuda: string,
  ) => Promise<void>;
}

interface AyudaSelectOption {
  id: string;
  nombre_articulo: string;
  categoria: string;
}

function RecibidaForm({
  onClose,
  onSave,
}: Omit<RecibidaModalProps, "opened">) {
  const { rates } = useRates();
  const [fecha, setFecha] = useState<Date | null>(() => new Date());
  const [entidadDonante, setEntidadDonante] = useState("");
  const [montoOCantidad, setMontoOCantidad] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Catálogo de Ayudas
  const [idAyuda, setIdAyuda] = useState<string | null>(null);

  // Valoración Financiera
  const [esMonetario, setEsMonetario] = useState(true);
  const [moneda, setMoneda] = useState<string | null>("USD");
  const [montoOriginal, setMontoOriginal] = useState<number | string>("");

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
    if (!entidadDonante.trim()) {
      setError("La entidad donante es requerida");
      return;
    }
    if (!idAyuda) {
      setError("Debes clasificar la donación con un artículo del catálogo");
      return;
    }
    if (!montoOCantidad.trim()) {
      setError("El detalle de la donación (qué se recibió) es requerido");
      return;
    }

    let finalMontoOriginal: number | null = null;
    let finalTasaCambio: number | null = null;
    let finalMontoEquivalenteUsd: number | null = null;

    if (esMonetario) {
      const origNum = Number(montoOriginal);
      const tasaNum = Number(tasaCambio);

      if (isNaN(origNum) || origNum <= 0) {
        setError("El monto de valoración contable debe ser mayor que 0");
        return;
      }
      if (isNaN(tasaNum) || tasaNum <= 0) {
        setError("La tasa de cambio debe ser mayor que 0");
        return;
      }

      finalMontoOriginal = origNum;
      finalTasaCambio = tasaNum;
      finalMontoEquivalenteUsd = origNum / tasaNum;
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
        entidadDonante,
        montoOCantidad.trim(),
        observaciones,
        esMonetario ? moneda || "USD" : "USD",
        finalMontoOriginal,
        finalTasaCambio,
        finalMontoEquivalenteUsd,
        idAyuda,
      );
      onClose();
    } catch (err: unknown) {
      console.error(err);
      setError(
        getErrorMessage(
          err,
          "Error al registrar la donación. Intenta de nuevo.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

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
          {/* Columna Izquierda: Información General */}
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Stack gap="sm">
              <Text fw={700} size="sm" c="teal">
                1. Datos de la Donación
              </Text>

              <DateInput
                label="Fecha del Ingreso"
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

              <TextInput
                label="Entidad Donante / Benefactor"
                placeholder="Ej. Farmatodo, Chevron, Particular Anónimo"
                required
                value={entidadDonante}
                onChange={(e) => setEntidadDonante(e.target.value)}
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
                label="Artículo / Donativo del Catálogo"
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
                label="Detalle / Descripción de la Donación"
                placeholder="Ej. 10 cajas de Ensure, 5 botes de Medicamento"
                required
                value={montoOCantidad}
                onChange={(e) => setMontoOCantidad(e.target.value)}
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

          {/* Columna Derecha: Valoración Financiera y Notas */}
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Stack gap="sm">
              <Text fw={700} size="sm" c="teal">
                2. Valoración Financiera & Notas
              </Text>

              <Card withBorder radius="md" p="sm" bg="var(--anican-bg-card)">
                <Stack gap="xs">
                  <Switch
                    label="¿Deseas registrar una valoración financiera?"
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
                          label="Monto Estimado"
                          placeholder="Ej. 500"
                          required
                          min={0.01}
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
                              color: "var(--anican-teal)",
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {formatUsd(equivalenciaUsdCalculada, { withCode: true })}
                          </strong>
                        </Text>
                      )}
                    </>
                  )}
                </Stack>
              </Card>

              <Textarea
                label="Observaciones"
                placeholder="Detalles adicionales, referencia bancaria..."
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
          <Button type="submit" color="teal" loading={loading}>
            Registrar Ingreso
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

export function RecibidaModal({
  opened,
  onClose,
  onSave,
}: RecibidaModalProps) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="Registrar Donación Recibida (Ingreso)"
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
      {opened && <RecibidaForm onClose={onClose} onSave={onSave} />}
    </Modal>
  );
}
