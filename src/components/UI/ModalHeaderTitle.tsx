import React from "react";
import { Group, Text, ThemeIcon } from "@mantine/core";

export interface ModalHeaderTitleProps {
  icon?: React.ReactNode;
  title: string;
  badge?: React.ReactNode;
}

export const ModalHeaderTitle: React.FC<ModalHeaderTitleProps> = ({
  icon,
  title,
  badge,
}) => (
  <Group gap="xs" wrap="nowrap">
    {icon && (
      <ThemeIcon color="orange" variant="light" size="md" radius="md">
        {icon}
      </ThemeIcon>
    )}
    <Text component="span" fw={700} size="lg" c="var(--anican-azul-oscuro)">
      {title}
    </Text>
    {badge}
  </Group>
);
