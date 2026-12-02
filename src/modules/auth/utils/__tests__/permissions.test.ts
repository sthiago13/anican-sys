import { describe, expect, it } from "vitest";
import { derivePermissions } from "../permissions";

describe("auth/permissions", () => {
  it("grants full permissions when role is Administrador", () => {
    const perms = derivePermissions("Administrador", false);

    expect(perms.loading).toBe(false);
    expect(perms.role).toBe("Administrador");
    expect(perms.isAdmin).toBe(true);
    expect(perms.canManageCatalogs).toBe(true);
    expect(perms.canManageDonations).toBe(true);
    expect(perms.canViewPendingDonations).toBe(true);
    expect(perms.canManageRates).toBe(true);
    expect(perms.canManageUsers).toBe(true);
    expect(perms.canManageBranding).toBe(true);
    expect(perms.canViewCaja).toBe(true);
    expect(perms.canDeleteRepresentatives).toBe(true);
    expect(perms.canDeletePatients).toBe(true);
  });

  it("restricts administrative permissions for Voluntario", () => {
    const perms = derivePermissions("Voluntario", false);

    expect(perms.isAdmin).toBe(false);
    expect(perms.role).toBe("Voluntario");
    expect(perms.canManageCatalogs).toBe(false);
    expect(perms.canManageDonations).toBe(false);
    expect(perms.canViewPendingDonations).toBe(false);
    expect(perms.canManageRates).toBe(false);
    expect(perms.canManageUsers).toBe(false);
    expect(perms.canManageBranding).toBe(false);
    expect(perms.canViewCaja).toBe(false);
    expect(perms.canDeleteRepresentatives).toBe(false);
    expect(perms.canDeletePatients).toBe(false);
  });

  it("normalizes undefined role to null and preserves loading flag", () => {
    const perms = derivePermissions(undefined, true);

    expect(perms.loading).toBe(true);
    expect(perms.role).toBeNull();
    expect(perms.isAdmin).toBe(false);
  });
});
