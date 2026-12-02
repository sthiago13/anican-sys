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
