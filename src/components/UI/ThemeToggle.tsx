import { ActionIcon, Tooltip, useComputedColorScheme, useMantineColorScheme } from "@mantine/core";
import { IconMoon, IconSun } from "@tabler/icons-react";

export function ThemeToggle() {
  const { setColorScheme } = useMantineColorScheme();
  const computedColorScheme = useComputedColorScheme("light", {
    getInitialValueInEffect: true,
  });

  const isDark = computedColorScheme === "dark";

  const handleToggle = () => {
    setColorScheme(isDark ? "light" : "dark");
  };

  return (
    <Tooltip
      label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      withArrow
    >
      <ActionIcon
        variant="default"
        size="lg"
        radius="md"
        onClick={handleToggle}
        aria-label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      >
        {isDark ? (
          <IconSun size={18} stroke={1.75} />
        ) : (
          <IconMoon size={18} stroke={1.75} />
        )}
      </ActionIcon>
    </Tooltip>
  );
}
