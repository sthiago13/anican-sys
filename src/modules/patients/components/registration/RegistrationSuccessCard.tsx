import React from "react";
import { Box, Card, Stack, Text, Title } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";

export const RegistrationSuccessCard: React.FC = () => {
  return (
    <Card
      withBorder
      radius="md"
      p="xl"
      shadow="sm"
      style={{ maxWidth: 600, margin: "0 auto" }}
      className="anican-fade-in"
    >
      <Stack align="center" gap="md" py="xl">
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
        <Title order={3} c="var(--anican-azul-oscuro)">
          ¡Registro Exitoso!
        </Title>
        <Text c="dimmed" ta="center">
          El representante y el paciente han sido registrados correctamente en el
          sistema. Redirigiendo...
        </Text>
      </Stack>
    </Card>
  );
};
