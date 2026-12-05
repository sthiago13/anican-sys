import type { ReactNode } from "react";
import { ActionIcon, Group, Title, Tooltip } from "@mantine/core";
import { IconHelpCircle } from "@tabler/icons-react";

export interface PageTitleProps {
  title: string;
  description: string;
  icon?: ReactNode;
}

export function PageTitle({ title, description, icon }: PageTitleProps) {
  return (
    <Group gap={8} align="center" wrap="nowrap">
      {icon}
      <Title
        order={1}
        style={{
          letterSpacing: -1,
          color: "var(--anican-azul-oscuro)",
        }}
      >
        {title}
      </Title>
      <Tooltip
        label={description}
        multiline
        maw={320}
        withArrow
        position="right"
        events={{ hover: true, focus: true, touch: true }}
      >
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          radius="xl"
          aria-label={`Información sobre ${title}`}
          style={{
            color: "var(--anican-text-muted)",
            marginTop: 2,
            flexShrink: 0,
          }}
        >
          <IconHelpCircle size={18} stroke={1.75} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}
