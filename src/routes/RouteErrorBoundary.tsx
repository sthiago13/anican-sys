import { Button as MantineButton, Card, Center, Group, Stack, Text, ThemeIcon, Title } from "@mantine/core";
import { IconAlertTriangle, IconHome, IconRefresh } from "@tabler/icons-react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";

export function RouteErrorBoundary() {
  const error = useRouteError();

  let detail = "Ocurrió un fallo inesperado al renderizar esta vista.";
  if (isRouteErrorResponse(error)) {
    detail = `${error.status} ${error.statusText || "Error de navegación"}`;
  } else if (error instanceof Error && error.message) {
    detail = error.message;
  }

  return (
    <Center
      style={{
        minHeight: "100vh",
        padding: 24,
        backgroundColor: "var(--anican-bg)",
      }}
    >
      <Card
        withBorder
        radius="md"
        p="xl"
        shadow="sm"
        style={{
          maxWidth: 460,
          width: "100%",
          backgroundColor: "var(--anican-bg-card)",
          borderColor: "var(--anican-border)",
        }}
      >
        <Stack align="center" gap="md" ta="center">
          <ThemeIcon color="orange" variant="light" size={52} radius="xl">
            <IconAlertTriangle size={28} stroke={1.75} />
          </ThemeIcon>

          <Stack gap={6}>
            <Title order={2} size="h3" c="var(--anican-azul-oscuro)">
              Ocurrió un error inesperado
            </Title>
            <Text size="sm" c="dimmed">
              {detail}
            </Text>
          </Stack>

          <Group gap="sm" justify="center" wrap="wrap" mt="xs">
            <MantineButton
              leftSection={<IconRefresh size={16} />}
              color="orange"
              radius="md"
              onClick={() => window.location.reload()}
            >
              Recargar página
            </MantineButton>
            <MantineButton
              component={Link}
              to="/"
              variant="outline"
              color="gray"
              radius="md"
              leftSection={<IconHome size={16} />}
            >
              Volver al Panel de Control
            </MantineButton>
          </Group>
        </Stack>
      </Card>
    </Center>
  );
}
