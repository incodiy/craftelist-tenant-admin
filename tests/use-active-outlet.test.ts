import { afterEach, describe, expect, it } from "vitest";
import { useOutletScopeLockStore } from "../src/stores/outlet-scope-lock";
import { useTenantContextStore } from "../src/stores/tenant-context";

describe("global activeOutletId store contract", () => {
  afterEach(() => {
    useTenantContextStore.getState().reset();
    useOutletScopeLockStore.setState({ lockCount: 0 });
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

  it("ref-counts tenant-scope lock cleanly across concurrent mounts and double release", () => {
    expect(useOutletScopeLockStore.getState().lockCount).toBe(0);
    const releaseA = useOutletScopeLockStore.getState().acquire();
    const releaseB = useOutletScopeLockStore.getState().acquire();
    expect(useOutletScopeLockStore.getState().lockCount).toBe(2);

    // Double release of the same handle must not under-decrement
    releaseA();
    releaseA();
    expect(useOutletScopeLockStore.getState().lockCount).toBe(1);

    releaseB();
    expect(useOutletScopeLockStore.getState().lockCount).toBe(0);
  });
});
