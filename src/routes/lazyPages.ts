import { lazy } from "react";

export const Login = lazy(() =>
  import("../modules/auth/components/Login").then((m) => ({
    default: m.Login,
  })),
);
export const DashboardView = lazy(() =>
  import("../modules/dashboard/components/DashboardView").then((m) => ({
    default: m.DashboardView,
  })),
);
export const PatientsView = lazy(() =>
  import("../modules/patients/components/PatientsView").then((m) => ({
    default: m.PatientsView,
  })),
);
export const RepresentativesView = lazy(() =>
  import("../modules/representatives/components/RepresentativesView").then(
    (m) => ({ default: m.RepresentativesView }),
  ),
);
export const RegistrationStepper = lazy(() =>
  import("../modules/patients/components/RegistrationStepper").then((m) => ({
    default: m.RegistrationStepper,
  })),
);
export const DonationsView = lazy(() =>
  import("../modules/donations/components/DonationsView").then((m) => ({
    default: m.DonationsView,
  })),
);
export const CajaView = lazy(() =>
  import("../modules/caja/components/CajaView").then((m) => ({
    default: m.CajaView,
  })),
);
export const ReportsView = lazy(() =>
  import("../modules/reports/components/ReportsView").then((m) => ({
    default: m.ReportsView,
  })),
);
export const SettingsView = lazy(() =>
  import("../modules/settings/components/SettingsView").then((m) => ({
    default: m.SettingsView,
  })),
);
export const DiagnosticsView = lazy(() =>
  import("../modules/diagnostics/components/DiagnosticsView").then((m) => ({
    default: m.DiagnosticsView,
  })),
);
export const UsersView = lazy(() =>
  import("../modules/users/components/UsersView").then((m) => ({
    default: m.UsersView,
  })),
);
export const AyudasView = lazy(() =>
  import("../modules/ayudas/components/AyudasView").then((m) => ({
    default: m.AyudasView,
  })),
);
