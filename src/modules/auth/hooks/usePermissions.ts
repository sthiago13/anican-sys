import { derivePermissions } from "../utils/permissions";
import { useAuth } from "./useAuth";

export { derivePermissions };

export function usePermissions() {
  const { perfil, loading } = useAuth();
  return derivePermissions(perfil?.rol, loading);
}
