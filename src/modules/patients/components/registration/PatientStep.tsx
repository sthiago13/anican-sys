import React from "react";
import { Alert, Grid, Select, Stack, TextInput } from "@mantine/core";
import { DateInput } from "@mantine/dates";
import { IconAlertCircle, IconCalendar } from "@tabler/icons-react";
import { normalizeDateInput } from "../../../../utils/date";
import { type Diagnostico } from "../../types";

interface PatientStepProps {
  pacNombres: string;
  onChangePacNombres: (val: string) => void;
  pacApellidos: string;
  onChangePacApellidos: (val: string) => void;
  fechaNacimiento: Date | null;
  onChangeFechaNacimiento: (val: Date | null) => void;
  diagnostico: string;
  onChangeDiagnostico: (val: string) => void;
  diagnosticos: Diagnostico[];
  sexo: string | null;
  onChangeSexo: (val: string | null) => void;
  estado: string | null;
  onChangeEstado: (val: string | null) => void;
  errors: Record<string, string>;
}

const inputStyles = {
  label: {
    fontWeight: 600,
    marginBottom: 4,
    color: "var(--anican-azul-oscuro)",
  },
  input: { borderRadius: 8 },
};

export const PatientStep: React.FC<PatientStepProps> = ({
  pacNombres,
  onChangePacNombres,
  pacApellidos,
  onChangePacApellidos,
  fechaNacimiento,
  onChangeFechaNacimiento,
  diagnostico,
  onChangeDiagnostico,
  diagnosticos,
  sexo,
  onChangeSexo,
  estado,
  onChangeEstado,
  errors,
}) => {
  return (
    <Stack gap="md" mt="xl">
      <Alert
        icon={<IconAlertCircle size={16} />}
        color="orange"
        variant="light"
        title="Datos del Paciente"
      >
        Ingresa los datos del niño o niña. Este paciente se vinculará
        automáticamente al representante registrado en el paso anterior.
      </Alert>

      <Grid>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <TextInput
            label="Nombres"
            placeholder="Carlos Andrés"
            required
            value={pacNombres}
            onChange={(e) => onChangePacNombres(e.target.value)}
            error={errors.pacNombres}
            styles={inputStyles}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <TextInput
            label="Apellidos"
            placeholder="García López"
            required
            value={pacApellidos}
            onChange={(e) => onChangePacApellidos(e.target.value)}
            error={errors.pacApellidos}
            styles={inputStyles}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <DateInput
            label="Fecha de Nacimiento"
            placeholder="Selecciona una fecha"
            required
            leftSection={<IconCalendar size={16} stroke={1.5} />}
            value={fechaNacimiento}
            onChange={(date) =>
              onChangeFechaNacimiento(normalizeDateInput(date))
            }
            maxDate={new Date()}
            error={errors.fechaNacimiento}
            styles={inputStyles}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Select
            label="Diagnóstico"
            placeholder="Seleccionar diagnóstico"
            value={diagnostico}
            onChange={(val) => onChangeDiagnostico(val || "")}
            data={diagnosticos.map((d) => ({ value: d.id, label: d.nombre }))}
            searchable
            clearable
            styles={inputStyles}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Select
            label="Sexo"
            placeholder="Seleccionar"
            data={[
              { value: "Masculino", label: "Masculino" },
              { value: "Femenino", label: "Femenino" },
            ]}
            value={sexo}
            onChange={onChangeSexo}
            styles={inputStyles}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Select
            label="Estado"
            placeholder="Seleccionar"
            data={[
              { value: "Activo", label: "Activo" },
              { value: "Inactivo", label: "Inactivo" },
              { value: "Fallecido", label: "Fallecido" },
            ]}
            value={estado}
            onChange={onChangeEstado}
            styles={inputStyles}
          />
        </Grid.Col>
      </Grid>
    </Stack>
  );
};
