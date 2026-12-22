import { afterEach, describe, expect, it, vi } from "vitest";
import { loginAndResolveTenant } from "../src/lib/auth-flow";

vi.mock("../src/lib/env", () => ({
  readApiBaseUrl: () => "https://api.craftelist.test/api/v1",
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("loginAndResolveTenant (no manual Tenant UUID)", () => {
  it("auto-selects single tenant and calls /auth/me with Bearer token only", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse({
          success: true,
          message: "ok",
          data: { access_token: "jwt-1" },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          success: true,
          message: "ok",
          data: {
            user_id: "u-1",
            email: "owner@ovenibu.demo.local",
            is_superadmin: false,
            memberships: [
              {
                tenant_id: "t-oven-ibu",
                tenant_slug: "oven-ibu",
                business_name: "Oven Ibu Bakery",
                role: "OWNER",
              },
            ],
          },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await loginAndResolveTenant("owner@ovenibu.demo.local", "pw-test-123");
    expect(res).toEqual({
      kind: "single",
      accessToken: "jwt-1",
      userEmail: "owner@ovenibu.demo.local",
      tenantId: "t-oven-ibu",
    });

    const [meUrl, meInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(meUrl).toBe("https://api.craftelist.test/api/v1/auth/me");
    const headers = meInit.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer jwt-1");
    expect(headers["X-Tenant-Id"]).toBeUndefined();
  });

  it("returns multiple branch for tenant picker when user has >1 memberships", async () => {
    const memberships = [
      { tenant_id: "t-1", tenant_slug: "oven-ibu", business_name: "Oven Ibu", role: "OWNER" },
      { tenant_id: "t-2", tenant_slug: "roti-nusantara", business_name: "Roti Nusantara", role: "ADMIN_OUTLET" },
    ];
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockJsonResponse({ success: true, message: "ok", data: { access_token: "jwt-2" } }))
      .mockResolvedValueOnce(
        mockJsonResponse({
          success: true,
          message: "ok",
          data: { user_id: "u-2", email: "multi@demo.local", is_superadmin: false, memberships },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await loginAndResolveTenant("multi@demo.local", "pw-test-123");
    expect(res).toEqual({
      kind: "multiple",
      accessToken: "jwt-2",
      userEmail: "multi@demo.local",
      memberships,
    });
  });

  it("returns honest none message when account has zero tenant memberships", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockJsonResponse({ success: true, message: "ok", data: { access_token: "jwt-3" } }))
      .mockResolvedValueOnce(
        mockJsonResponse({
          success: true,
          message: "ok",
          data: { user_id: "u-3", email: "orphan@demo.local", is_superadmin: false, memberships: [] },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await loginAndResolveTenant("orphan@demo.local", "pw-test-123");
    expect(res.kind).toBe("none");
    if (res.kind === "none") {
      expect(res.message).toContain("belum terhubung");
    }
  });
});
