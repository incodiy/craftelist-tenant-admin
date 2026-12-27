import { afterEach, describe, expect, it } from "vitest";
import { useTenantContextStore } from "../src/stores/tenant-context";

describe("global activeOutletId store contract", () => {
  afterEach(() => {
    useTenantContextStore.getState().reset();
  });

  it("defaults to null (Semua Outlet) and switches cleanly per outlet", () => {
    expect(useTenantContextStore.getState().activeOutletId).toBeNull();
    useTenantContextStore.getState().setActiveOutlet("out-bdg-01");
    expect(useTenantContextStore.getState().activeOutletId).toBe("out-bdg-01");
    useTenantContextStore.getState().setActiveOutlet(null);
    expect(useTenantContextStore.getState().activeOutletId).toBeNull();
  });

  it("resets activeOutletId on tenant switch to prevent cross-tenant filter leaks", () => {
    useTenantContextStore.getState().setSession({
      accessToken: "tok",
      userEmail: "owner@ovenibu.id",
      tenantId: "tnt-a",
      role: "OWNER",
    });
    useTenantContextStore.getState().setActiveOutlet("out-a1");
    useTenantContextStore.getState().switchTenant("tnt-b");
    expect(useTenantContextStore.getState().activeOutletId).toBeNull();
  });
});
