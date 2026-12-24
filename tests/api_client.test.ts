import { afterEach, describe, expect, it, vi } from "vitest";
import { buildTenantHeaders, tenantRequest } from "../src/lib/api-client";
import { useTenantContextStore } from "../src/stores/tenant-context";

describe("tenant api-client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useTenantContextStore.getState().reset();
  });

  it("includes X-Tenant-Id and Bearer token when provided", () => {
    expect(buildTenantHeaders(null, null)).toEqual({});
    expect(buildTenantHeaders("t-01", "jwt-01")).toEqual({
      "X-Tenant-Id": "t-01",
      Authorization: "Bearer jwt-01",
    });
  });

  it("propagates honest error envelope message on HTTP 409", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({
          success: false,
          message: "Tidak dapat menghapus OWNER aktif terakhir",
        }),
      }),
    );
    await expect(
      tenantRequest(
        "/tenant/members/1",
        { method: "DELETE" },
        { token: "jwt-01", tenantId: "t-01" },
        "https://api.example.test/api/v1",
      ),
    ).rejects.toThrow("OWNER aktif terakhir");
  });

  it("silently refreshes access token on 401 and retries original request", async () => {
    useTenantContextStore.getState().setSession({
      accessToken: "expired-jwt",
      refreshToken: "valid-refresh",
      userEmail: "owner@demo.local",
      tenantId: "t-01",
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ success: false, message: "Token kedaluwarsa" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          message: "ok",
          data: { access_token: "fresh-jwt", refresh_token: "fresh-refresh" },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ success: true, message: "ok", data: [{ id: "u-1" }] }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const res = await tenantRequest<Array<{ id: string }>>(
      "/masters/units",
      { method: "GET" },
      { token: "expired-jwt", tenantId: "t-01" },
      "https://api.example.test/api/v1",
    );
    expect(res.data).toEqual([{ id: "u-1" }]);
    expect(useTenantContextStore.getState().accessToken).toBe("fresh-jwt");
    expect(useTenantContextStore.getState().refreshToken).toBe("fresh-refresh");
  });

  it("auto-injects active store token and X-Tenant-Id when auth arg is omitted", async () => {
    useTenantContextStore.getState().setSession({
      accessToken: "store-jwt",
      refreshToken: "store-refresh",
      userEmail: "owner@demo.local",
      tenantId: "t-store",
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, message: "ok", data: [] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await tenantRequest(
      "/inventory/opnames",
      { method: "GET" },
      undefined,
      "https://api.example.test/api/v1",
    );

    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer store-jwt");
    expect(headers["X-Tenant-Id"]).toBe("t-store");
  });

  it("respects explicit tenantId: null without falling back to store tenant", async () => {
    useTenantContextStore.getState().setSession({
      accessToken: "store-jwt",
      refreshToken: "store-refresh",
      userEmail: "owner@demo.local",
      tenantId: "t-store",
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, message: "ok", data: { email: "owner@demo.local" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await tenantRequest(
      "/auth/me",
      { method: "GET" },
      { token: "login-jwt", tenantId: null },
      "https://api.example.test/api/v1",
    );

    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer login-jwt");
    expect(headers["X-Tenant-Id"]).toBeUndefined();
  });
});
