import { createBrowserRouter, Navigate } from "react-router-dom";
import { MainLayout } from "../components/Layout/MainLayout";
import { ProtectedRoute } from "./ProtectedRoute";
import { RoleProtectedRoute } from "./RoleProtectedRoute";
import { LazyPage } from "./LazyPage";
import { RouteErrorBoundary } from "./RouteErrorBoundary";
import {
  Login,
  DashboardView,
  PatientsView,
  RepresentativesView,
  RegistrationStepper,
  DonationsView,
  CajaView,
  ReportsView,
  SettingsView,
  DiagnosticsView,
  UsersView,
  AyudasView,
} from "./lazyPages";

export const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <LazyPage>
        <Login />
      </LazyPage>
    ),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        index: true,
        element: (
          <LazyPage>
            <DashboardView />
          </LazyPage>
        ),
      },
      {
        path: "pacientes",
        element: (
          <LazyPage>
            <PatientsView />
          </LazyPage>
        ),
      },
      {
        path: "representantes",
        element: (
          <LazyPage>
            <RepresentativesView />
          </LazyPage>
        ),
      },
      {
        path: "registro",
        element: (
          <LazyPage>
            <RegistrationStepper />
          </LazyPage>
        ),
      },
      {
        path: "donaciones",
        element: (
          <LazyPage>
            <DonationsView />
          </LazyPage>
        ),
      },
      {
        path: "caja",
        element: (
          <RoleProtectedRoute requiredPermission="canViewCaja">
            <LazyPage>
              <CajaView />
            </LazyPage>
          </RoleProtectedRoute>
        ),
      },
      {
        path: "reportes",
        element: (
          <LazyPage>
            <ReportsView />
          </LazyPage>
        ),
      },
      {
        path: "configuracion",
        element: (
          <LazyPage>
            <SettingsView />
          </LazyPage>
        ),
      },
      {
        path: "diagnosticos",
        element: (
          <LazyPage>
            <DiagnosticsView />
          </LazyPage>
        ),
      },
      {
        path: "usuarios",
        element: (
          <RoleProtectedRoute requiredPermission="canManageUsers">
            <LazyPage>
              <UsersView />
            </LazyPage>
          </RoleProtectedRoute>
        ),
      },
      {
        path: "ayudas",
        element: (
          <LazyPage>
            <AyudasView />
          </LazyPage>
        ),
      },
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
