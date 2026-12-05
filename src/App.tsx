import {
  MantineProvider,
  Modal,
  createTheme,
  type MantineColorsTuple,
} from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import { RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "./routes";
import { AuthProvider } from "./modules/auth/hooks/useAuth";

const anicanOrange: MantineColorsTuple = [
  "#fff4e6",
  "#ffe8cc",
  "#ffd8a8",
  "#ffc078",
  "#ffa94d",
  "#f58b05",
  "#b85600",
  "#9a4500",
  "#7c3700",
  "#5e2900",
];

const theme = createTheme({
  primaryColor: "orange",
  primaryShade: { light: 6, dark: 6 },
  colors: {
    orange: anicanOrange,
  },
  fontFamily:
    'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  headings: {
    fontFamily:
      'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  components: {
    Modal: Modal.extend({
      defaultProps: {
        centered: true,
        radius: "md",
        overlayProps: { backgroundOpacity: 0.55 },
        removeScrollProps: { removeScrollBar: false },
        transitionProps: { transition: "fade", duration: 120 },
      },
      styles: {
        header: {
          borderBottom: "1px solid var(--anican-border)",
          paddingBottom: "var(--mantine-spacing-sm)",
          marginBottom: "var(--mantine-spacing-sm)",
        },
        title: {
          fontWeight: 700,
          fontSize: "var(--mantine-font-size-lg)",
          color: "var(--anican-azul-oscuro)",
          fontFamily: "var(--font-sans)",
        },
        overlay: {
          transform: "translateZ(0)",
          willChange: "opacity",
          contain: "strict",
        },
        content: {
          transform: "translateZ(0)",
          contain: "layout style paint",
        },
      },
    }),
  },
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 1000 * 60 * 5, // 5 minutos de caché por defecto
    }
  }
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MantineProvider theme={theme} defaultColorScheme="auto">
        <Notifications position="top-right" autoClose={4000} />
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </MantineProvider>
    </QueryClientProvider>
  );
}

export default App;
