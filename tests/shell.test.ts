import { afterEach, describe, expect, it, vi } from "vitest";
import { buildTenantHeaders } from "../src/lib/api-client";
import { readApiBaseUrl } from "../src/lib/env";
import { SURFACE_HEADER, SURFACE_VALUE } from "../src/middleware";
import { useTenantContextStore } from "../src/stores/tenant-context";

describe("craftelist-tenant-admin shell", () => {
  const originalEnv = process.env.NEXT_PUBLIC_API_BASE_URL;

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.NEXT_PUBLIC_API_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_API_BASE_URL = originalEnv;
    }
    useTenantContextStore.getState().reset();
  });

  it("fails fast when NEXT_PUBLIC_API_BASE_URL is missing", () => {
    delete process.env.NEXT_PUBLIC_API_BASE_URL;
    expect(() => readApiBaseUrl()).toThrow(/NEXT_PUBLIC_API_BASE_URL/);

    process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.craftelist.id/api/v1/";
    expect(readApiBaseUrl()).toBe("https://api.craftelist.id/api/v1");
  });

  it("builds X-Tenant-Id header and exposes tenant-admin surface constant", () => {
    expect(buildTenantHeaders("tnt-1")).toEqual({ "X-Tenant-Id": "tnt-1" });
    expect(buildTenantHeaders(null)).toEqual({});
    expect(SURFACE_HEADER).toBe("X-Craftelist-Surface");
    expect(SURFACE_VALUE).toBe("tenant-admin");
  });

  it("resets activeOutletId and clears cache callback on tenant switch (anti-cache leak)", () => {
    const onResetCache = vi.fn();
    useTenantContextStore.getState().switchTenant("tnt-a");
    useTenantContextStore.getState().setActiveOutlet("out-a1");
    expect(useTenantContextStore.getState().activeOutletId).toBe("out-a1");

    useTenantContextStore.getState().switchTenant("tnt-b", onResetCache);
    expect(useTenantContextStore.getState().activeTenantId).toBe("tnt-b");
    expect(useTenantContextStore.getState().activeOutletId).toBeNull();
    expect(onResetCache).toHaveBeenCalledTimes(1);
  });
});
