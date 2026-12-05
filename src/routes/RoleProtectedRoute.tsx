import React from "react";
import { Navigate } from "react-router-dom";
import { Center, Loader } from "@mantine/core";
import { usePermissions } from "../modules/auth/hooks/usePermissions";
import {
  hasPermission,
  type PermissionKey,
} from "../modules/auth/utils/permissions";

interface RoleProtectedRouteProps {
  requiredPermission: PermissionKey;
  redirectTo?: string;
  children: React.ReactNode;
}

export function RoleProtectedRoute({
  requiredPermission,
  redirectTo = "/",
  children,
}: RoleProtectedRouteProps) {
  const permissions = usePermissions();

  if (permissions.loading) {
    return (
      <Center style={{ height: "70vh" }}>
        <Loader color="orange" size="xl" type="bars" />
      </Center>
    );
  }

  if (!hasPermission(permissions, requiredPermission)) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
}
