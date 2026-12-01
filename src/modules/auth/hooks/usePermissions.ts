import { useAuth } from "./useAuth";

export function usePermissions() {
  const { perfil, loading } = useAuth();
  const isAdmin = perfil?.rol === "Administrador";

  return {
    loading,
    role: perfil?.rol ?? null,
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
