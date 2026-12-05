export function derivePermissions(
  role: string | null | undefined,
  loading: boolean,
) {
  const isAdmin = role === "Administrador";

  return {
    loading,
    role: role ?? null,
    isAdmin,
    canManageCatalogs: isAdmin,
    canManageDonations: isAdmin,
    canViewPendingDonations: isAdmin,
    canManageRates: isAdmin,
    canManageUsers: isAdmin,
    canManageBranding: isAdmin,
    canViewCaja: isAdmin,
    canDeleteRepresentatives: isAdmin,
    canDeletePatients: isAdmin,
  };
}

export type Permissions = ReturnType<typeof derivePermissions>;

export type PermissionKey = Exclude<
  {
    [K in keyof Permissions]: Permissions[K] extends boolean ? K : never;
  }[keyof Permissions],
  "loading"
>;

export function hasPermission(
  permissions: Permissions,
  requiredPermission: PermissionKey,
): boolean {
  return !permissions.loading && Boolean(permissions[requiredPermission]);
}
