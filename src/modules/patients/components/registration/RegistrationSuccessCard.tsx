import React from "react";
import { Box, Card, Group, Stack, Text, Title } from "@mantine/core";
import {
  IconArrowRight,
  IconCheck,
  IconPlus,
  IconUserPlus,
} from "@tabler/icons-react";
import { Button } from "../../../../components/UI/Button";

export interface RegistrationSuccessCardProps {
  patientName: string;
  representativeName: string;
  onRegisterAnother: () => void;
  onRegisterSameRep: () => void;
  onGoToPatients: () => void;
}

export const RegistrationSuccessCard: React.FC<
  RegistrationSuccessCardProps
> = ({
  patientName,
  representativeName,
  onRegisterAnother,
  onRegisterSameRep,
  onGoToPatients,
}) => {
  return (
    <Card
      withBorder
      radius="md"
      p="xl"
      shadow="sm"
      style={{ maxWidth: 640, margin: "0 auto" }}
      className="anican-fade-in"
    >
      <Stack align="center" gap="md" py="lg">
        <Box
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: "var(--anican-success-gradient)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <IconCheck
            size={32}
            color="var(--anican-text-on-brand)"
            stroke={2.5}
          />
        </Box>
        <Title order={2} c="var(--anican-azul-oscuro)" ta="center">
          ¡Registro Exitoso!
        </Title>
        <Text c="dimmed" ta="center" size="sm">
          El paciente{" "}
          <Text component="span" fw={700} c="var(--anican-azul-oscuro)">
            {patientName || "registrado"}
          </Text>{" "}
          quedó vinculado al representante{" "}
          <Text component="span" fw={700} c="var(--anican-azul-oscuro)">
            {representativeName || "asignado"}
          </Text>{" "}
          en el sistema.
        </Text>

        <Group justify="center" wrap="wrap" gap="sm" mt="sm">
          <Button
            leftSection={<IconUserPlus size={16} />}
            onClick={onRegisterAnother}
          >
            Registrar otro paciente
          </Button>
          <Button
            variant="light"
            leftSection={<IconPlus size={16} />}
            onClick={onRegisterSameRep}
          >
            Otro paciente del mismo representante
          </Button>
          <Button
            variant="outline"
            color="gray"
            leftSection={<IconArrowRight size={16} />}
            onClick={onGoToPatients}
          >
            Ir a Pacientes
          </Button>
        </Group>
      </Stack>
    </Card>
  );
};
