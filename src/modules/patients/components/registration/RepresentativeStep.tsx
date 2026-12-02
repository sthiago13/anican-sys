import React from "react";
import {
  Alert,
  Checkbox,
  Grid,
  Group,
  Select,
  Stack,
  Textarea,
  TextInput,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconHome,
  IconId,
  IconPhone,
  IconUser,
} from "@tabler/icons-react";
import { Button } from "../../../../components/UI/Button";
import { type Representante } from "../../types";

interface RepresentativeStepProps {
  isExistingRepresentative: boolean;
  onToggleExisting: (checked: boolean) => void;
  representantesList: Representante[];
  selectedRepId: string | null;
  onSelectExistingRep: (repId: string | null) => void;
  onOpenEditModal: () => void;
  cedula: string;
  onChangeCedula: (val: string) => void;
  repNombres: string;
  onChangeRepNombres: (val: string) => void;
  telefono1: string;
  onChangeTelefono1: (val: string) => void;
  telefono2: string;
  onChangeTelefono2: (val: string) => void;
  residencia: string;
  onChangeResidencia: (val: string) => void;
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

export const RepresentativeStep: React.FC<RepresentativeStepProps> = ({
  isExistingRepresentative,
  onToggleExisting,
  representantesList,
  selectedRepId,
  onSelectExistingRep,
  onOpenEditModal,
  cedula,
  onChangeCedula,
  repNombres,
  onChangeRepNombres,
  telefono1,
  onChangeTelefono1,
  telefono2,
  onChangeTelefono2,
  residencia,
  onChangeResidencia,
  errors,
}) => {
  return (
    <Stack gap="md" mt="xl">
      <Alert
        icon={<IconAlertCircle size={16} />}
        color="blue"
        variant="light"
        title="Datos del Representante"
      >
        Ingresa los datos del padre, madre o tutor legal del paciente. Estos
        datos son requeridos para el registro.
      </Alert>

      <Checkbox
        label="¿El representante ya está registrado en el sistema?"
        checked={isExistingRepresentative}
        onChange={(e) => onToggleExisting(e.currentTarget.checked)}
        styles={{
          label: {
            fontWeight: 600,
            color: "var(--anican-azul-oscuro)",
          },
        }}
      />

      {isExistingRepresentative && (
        <Stack gap="xs">
          <Select
            label="Buscar Representante Registrado"
            placeholder="Escribe la cédula o el nombre del representante"
            data={representantesList.map((r) => ({
              value: r.id,
              label: `${r.cedula} - ${r.nombres}`,
            }))}
            value={selectedRepId}
            onChange={onSelectExistingRep}
            searchable
            clearable
            error={errors.selectedRepId}
            nothingFoundMessage="No se encontraron representantes con ese criterio"
            styles={inputStyles}
          />
          {selectedRepId && (
            <Group justify="flex-end">
              <Button
                variant="subtle"
                size="xs"
                color="orange"
                onClick={onOpenEditModal}
                styles={{
                  root: {
                    height: 28,
                    padding: "0 8px",
                  },
                }}
              >
                Editar datos de este representante
              </Button>
            </Group>
          )}
        </Stack>
      )}

      {(!isExistingRepresentative || selectedRepId) && (
        <Grid>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <TextInput
              label="Cédula de Identidad"
              placeholder="V-12345678"
              required
              leftSection={<IconId size={16} stroke={1.5} />}
              value={cedula}
              onChange={(e) => onChangeCedula(e.target.value)}
              error={errors.cedula}
              disabled={isExistingRepresentative}
              styles={inputStyles}
            />
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <TextInput
              label="Nombres Completos"
              placeholder="María García"
              required
              leftSection={<IconUser size={16} stroke={1.5} />}
              value={repNombres}
              onChange={(e) => onChangeRepNombres(e.target.value)}
              error={errors.repNombres}
              disabled={isExistingRepresentative}
              styles={inputStyles}
            />
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <TextInput
              label="Teléfono Principal"
              placeholder="+58 412-1234567"
              leftSection={<IconPhone size={16} stroke={1.5} />}
              value={telefono1}
              onChange={(e) => onChangeTelefono1(e.target.value)}
              disabled={isExistingRepresentative}
              styles={inputStyles}
            />
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <TextInput
              label="Teléfono Secundario"
              placeholder="+58 424-7654321"
              leftSection={<IconPhone size={16} stroke={1.5} />}
              value={telefono2}
              onChange={(e) => onChangeTelefono2(e.target.value)}
              disabled={isExistingRepresentative}
              styles={inputStyles}
            />
          </Grid.Col>
          <Grid.Col span={12}>
            <Textarea
              label="Residencia"
              placeholder="Dirección completa del representante"
              leftSection={<IconHome size={16} stroke={1.5} />}
              value={residencia}
              onChange={(e) => onChangeResidencia(e.target.value)}
              minRows={2}
              disabled={isExistingRepresentative}
              styles={inputStyles}
            />
          </Grid.Col>
        </Grid>
      )}
    </Stack>
  );
};
