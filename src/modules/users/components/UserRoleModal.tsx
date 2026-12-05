import React, { useState } from "react";
import { Modal, Select, Stack, Text, Group } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { Button } from "../../../components/UI/Button";
import { getErrorMessage } from "../../../utils/error";
import { type Perfil } from "../../auth/hooks/useAuth";

interface UserRoleModalProps {
  opened: boolean;
  onClose: () => void;
  usuario: Perfil | null;
  onSave: (userId: string, nuevoRol: string) => Promise<void>;
}

interface UserRoleFormProps {
  usuario: Perfil | null;
  onClose: () => void;
  onSave: UserRoleModalProps["onSave"];
}

function UserRoleForm({ usuario, onClose, onSave }: UserRoleFormProps) {
  const [rol, setRol] = useState<string | null>(usuario?.rol ?? null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usuario || !rol) return;
    setLoading(true);
    try {
      await onSave(usuario.id, rol);
      onClose();
    } catch (err) {
      notifications.show({
        title: "Error al actualizar rol",
        message: getErrorMessage(err, "No se pudo actualizar el rol del usuario."),
        color: "red",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <Text size="sm">
          Modifica el rol de <strong>{usuario?.nombres}</strong>. Esto cambiará
          sus permisos de acceso globales dentro del sistema.
        </Text>

        <Select
          label="Rol del Usuario"
          placeholder="Seleccionar rol"
          required
          data={[
            { value: "Administrador", label: "Administrador" },
            { value: "Voluntario", label: "Voluntario" },
          ]}
          value={rol}
          onChange={setRol}
          styles={{
            label: {
              fontWeight: 600,
              color: "var(--anican-azul-oscuro)",
              marginBottom: 4,
            },
            input: { borderRadius: 8 },
          }}
        />

        <Group justify="flex-end" mt="md">
          <Button
            variant="outline"
            color="gray"
            onClick={onClose}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button type="submit" loading={loading}>
            Guardar Cambios
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

export function UserRoleModal({
  opened,
  onClose,
  usuario,
  onSave,
}: UserRoleModalProps) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="Cambiar Rol de Usuario"
      centered
      radius="md"
      styles={{
        title: {
          fontWeight: 700,
          color: "var(--anican-azul-oscuro)",
        },
      }}
    >
      {opened && (
        <UserRoleForm
          key={usuario?.id ?? "none"}
          usuario={usuario}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
