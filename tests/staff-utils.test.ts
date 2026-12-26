import { describe, expect, it } from "vitest";
import {
  canEditTargetMember,
  canManageMembers,
  dedupIds,
  diffMemberPatch,
  getRoleMeta,
  isLastActiveOwner,
  roleOptionsForActor,
  sameIdSet,
  validateCreateStaffForm,
} from "../src/features/settings/staff-config";

describe("staff-config RBAC helpers", () => {
  it("resolves human-friendly labels and safe tones without raw enum leaks", () => {
    expect(getRoleMeta("OWNER").label).toBe("Pemilik Usaha");
    expect(getRoleMeta("ADMIN_OUTLET").label).toBe("Admin Outlet");
    expect(getRoleMeta("CASHIER").label).toBe("Kasir");
    expect(getRoleMeta("KITCHEN_WAREHOUSE").label).toBe("Dapur & Gudang");
    expect(getRoleMeta("CUSTOM_ROLE").label).toBe("CUSTOM ROLE");
  });

  it("enforces manager & OWNER-exclusive target permissions", () => {
    expect(canManageMembers("OWNER")).toBe(true);
    expect(canManageMembers("ADMIN_OUTLET")).toBe(true);
    expect(canManageMembers("CASHIER")).toBe(false);
    expect(canManageMembers("KITCHEN_WAREHOUSE")).toBe(false);

    expect(canEditTargetMember("OWNER", "OWNER")).toBe(true);
    expect(canEditTargetMember("ADMIN_OUTLET", "OWNER")).toBe(false);
    expect(canEditTargetMember("ADMIN_OUTLET", "CASHIER")).toBe(true);
    expect(canEditTargetMember("CASHIER", "CASHIER")).toBe(false);

    expect(roleOptionsForActor("OWNER").map((o) => o.value)).toContain("OWNER");
    expect(roleOptionsForActor("ADMIN_OUTLET").map((o) => o.value)).not.toContain("OWNER");
  });

  it("protects the last active OWNER from deactivation or deletion", () => {
    expect(isLastActiveOwner({ role: "OWNER", is_active: true }, 1)).toBe(true);
    expect(isLastActiveOwner({ role: "OWNER", is_active: true }, 2)).toBe(false);
    expect(isLastActiveOwner({ role: "OWNER", is_active: false }, 1)).toBe(false);
    expect(isLastActiveOwner({ role: "ADMIN_OUTLET", is_active: true }, 1)).toBe(false);
  });

  it("validates staff creation form for existing email and new account provisioning", () => {
    expect(
      validateCreateStaffForm({
        email: "kasir@ovenibu.id",
        createNewAccount: false,
        fullName: "",
        password: "",
        role: "CASHIER",
      }),
    ).toBeNull();
    expect(
      validateCreateStaffForm({
        email: "bukan-email",
        createNewAccount: false,
        fullName: "",
        password: "",
        role: "CASHIER",
      }),
    ).not.toBeNull();
    expect(
      validateCreateStaffForm({
        email: "baru@ovenibu.id",
        createNewAccount: true,
        fullName: "Rani",
        password: "short",
        role: "CASHIER",
      }),
    ).not.toBeNull();
    expect(
      validateCreateStaffForm({
        email: "baru@ovenibu.id",
        createNewAccount: true,
        fullName: "Rani Putri",
        password: "StrongPassword#1",
        role: "KITCHEN_WAREHOUSE",
      }),
    ).toBeNull();
  });

  it("computes minimal partial PATCH diffs and deduplicates outlet IDs", () => {
    expect(diffMemberPatch({ role: "CASHIER", is_active: true }, { role: "CASHIER", is_active: true })).toEqual({});
    expect(diffMemberPatch({ role: "CASHIER", is_active: true }, { role: "ADMIN_OUTLET", is_active: true })).toEqual({
      role: "ADMIN_OUTLET",
    });
    expect(diffMemberPatch({ role: "CASHIER", is_active: true }, { role: "CASHIER", is_active: false })).toEqual({
      is_active: false,
    });
    expect(dedupIds(["a", "b", "a", "c", "b"])).toEqual(["a", "b", "c"]);
    expect(sameIdSet(["a", "b"], ["b", "a", "a"])).toBe(true);
    expect(sameIdSet(["a"], ["a", "b"])).toBe(false);
  });
});
