import { useState } from "react";
import { ActionIcon, AppShell, Box, Burger, Group, Tooltip } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
} from "@tabler/icons-react";
import { Outlet } from "react-router-dom";
import { BrandIdentity } from "./BrandIdentity";
import { Sidebar } from "./Sidebar";
import { ThemeToggle } from "../UI/ThemeToggle";

export function MainLayout() {
  const [mobileOpened, { toggle: toggleMobile, close: closeMobile }] =
    useDisclosure(false);
  const [desktopOpened, setDesktopOpened] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("anican-sidebar-opened");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const toggleDesktop = () => {
    setDesktopOpened((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("anican-sidebar-opened", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return (
    <>
      <a href="#main-content" className="anican-skip-link">
        Saltar al contenido principal
      </a>

      <AppShell
        layout="alt"
        header={{ height: 60 }}
        navbar={{
          width: 260,
          breakpoint: "md",
          collapsed: { mobile: !mobileOpened, desktop: !desktopOpened },
        }}
        transitionDuration={260}
        transitionTimingFunction="cubic-bezier(0.22, 1, 0.36, 1)"
        padding={{ base: "md", sm: "lg", md: "xl" }}
        style={{ backgroundColor: "var(--anican-bg)" }}
      >
        <AppShell.Header
          style={{
            backgroundColor: "var(--anican-bg-card)",
            borderBottom: "1px solid var(--anican-border)",
          }}
        >
          <Group h="100%" px="md" justify="space-between" wrap="nowrap">
            <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
              <Burger
                hiddenFrom="md"
                opened={mobileOpened}
                onClick={toggleMobile}
                size="sm"
                aria-label={
                  mobileOpened
                    ? "Cerrar menú de navegación"
                    : "Abrir menú de navegación"
                }
              />

              <Tooltip
                label={desktopOpened ? "Ocultar menú lateral" : "Mostrar menú lateral"}
                position="right"
                withArrow
              >
                <ActionIcon
                  visibleFrom="md"
                  variant="subtle"
                  color="gray"
                  size="lg"
                  radius="md"
                  onClick={toggleDesktop}
                  aria-label={
                    desktopOpened ? "Ocultar menú lateral" : "Mostrar menú lateral"
                  }
                  aria-expanded={desktopOpened}
                >
                  {desktopOpened ? (
                    <IconLayoutSidebarLeftCollapse size={20} stroke={1.75} />
                  ) : (
                    <IconLayoutSidebarLeftExpand size={20} stroke={1.75} />
                  )}
                </ActionIcon>
              </Tooltip>

              <Box hiddenFrom="md" style={{ minWidth: 0 }}>
                <BrandIdentity compact />
              </Box>

              {!desktopOpened && (
                <Box visibleFrom="md" style={{ minWidth: 0 }}>
                  <BrandIdentity compact />
                </Box>
              )}
            </Group>

            <ThemeToggle />
          </Group>
        </AppShell.Header>

        <AppShell.Navbar
          p={0}
          style={{
            borderRight: "1px solid var(--anican-border)",
            backgroundColor: "var(--anican-bg-card)",
          }}
        >
          <Sidebar onNavigate={closeMobile} />
        </AppShell.Navbar>

        <AppShell.Main id="main-content" style={{ minWidth: 0 }}>
          <Outlet />
        </AppShell.Main>
      </AppShell>
    </>
  );
}
