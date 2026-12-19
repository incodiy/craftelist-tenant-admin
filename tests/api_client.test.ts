import { afterEach, describe, expect, it, vi } from "vitest";
import { buildTenantHeaders, tenantRequest } from "../src/lib/api-client";

describe("tenant api-client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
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
});
