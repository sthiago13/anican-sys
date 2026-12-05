import { Box, Group, Text } from "@mantine/core";
import { useBranding } from "../../modules/settings/hooks/useBranding";

const RibbonIcon = ({
  size = 22,
  color = "var(--anican-text-on-brand)",
}: {
  size?: number;
  color?: string;
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M12 2C9.5 2 7.5 4 7.5 6.5C7.5 9 10 12.5 12 16M12 2C14.5 2 16.5 4 16.5 6.5C16.5 9 14 12.5 12 16M12 16C11.5 17 9 21.5 6 22M12 16C12.5 17 15 21.5 18 22"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export interface BrandIdentityProps {
  compact?: boolean;
}

export function BrandIdentity({ compact = false }: BrandIdentityProps) {
  const { branding } = useBranding();
  const logoSize = compact ? 34 : 42;
  const fallbackSize = compact ? 34 : 40;

  return (
    <Group gap={compact ? "xs" : "sm"} wrap="nowrap" style={{ minWidth: 0 }}>
      {branding.logo_url ? (
        <Box
          style={{
            width: logoSize,
            height: logoSize,
            borderRadius: compact ? 8 : 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          <img
            src={branding.logo_url}
            alt={branding.nombre_fundacion}
            width={logoSize}
            height={logoSize}
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
          />
        </Box>
      ) : (
        <Box
          style={{
            width: fallbackSize,
            height: fallbackSize,
            borderRadius: compact ? 8 : 10,
            background:
              "linear-gradient(135deg, var(--anican-naranja), var(--anican-amarillo))",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <RibbonIcon
            size={compact ? 18 : 22}
            color="var(--anican-text-on-brand)"
          />
        </Box>
      )}

      <div style={{ minWidth: 0, overflow: "hidden" }}>
        <Text
          component="span"
          display="block"
          fw={800}
          truncate
          lh={1.15}
          style={{
            fontFamily: "var(--font-sans)",
            letterSpacing: -0.5,
            color: "var(--anican-azul-oscuro)",
            fontSize: compact ? 15 : 17,
          }}
        >
          {branding.nombre_fundacion || "Anican"}
        </Text>
        <Text
          size={compact ? "11px" : "xs"}
          c="dimmed"
          fw={500}
          truncate
          lh={1.2}
        >
          {branding.rif ? `RIF: ${branding.rif}` : "Fundación Cáncer Infantil"}
        </Text>
      </div>
    </Group>
  );
}
