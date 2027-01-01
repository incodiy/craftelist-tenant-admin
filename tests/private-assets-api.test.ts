import { beforeEach, describe, expect, it, vi } from "vitest";
import { listPrivateAssets, uploadPrivateAssetToStorage } from "../src/lib/private-assets-api";

vi.mock("../src/lib/api-client", () => ({
  tenantRequest: vi.fn(),
}));

import { tenantRequest } from "../src/lib/api-client";

const auth = { token: "tok", tenantId: "t-1" };

describe("private-assets-api", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200 }));
  });

  it("uploads via /assets/upload-url with ext/mime_type/asset_kind", async () => {
    vi.mocked(tenantRequest).mockResolvedValueOnce({
      success: true,
      message: "ok",
      data: { asset_id: "asset-1", upload_url: "https://storage.local/put" },
    });

    const file = new File(["abc"], "invoice.pdf", { type: "application/pdf" });
    const res = await uploadPrivateAssetToStorage(auth, file, "CASH_RECEIPT");

    expect(res).toEqual({ assetId: "asset-1", ext: "pdf", mime: "application/pdf" });
    expect(tenantRequest).toHaveBeenCalledWith(
      "/assets/upload-url",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          asset_kind: "CASH_RECEIPT",
          ext: "pdf",
          mime_type: "application/pdf",
          size_bytes: 3,
        }),
      }),
      auth,
    );
  });

  it("rejects unsupported file formats before calling server", async () => {
    const file = new File(["x"], "script.exe", { type: "application/octet-stream" });
    await expect(uploadPrivateAssetToStorage(auth, file, "CASH_RECEIPT")).rejects.toThrow(
      /Format berkas harus/,
    );
    expect(tenantRequest).not.toHaveBeenCalled();
  });

  it("builds listPrivateAssets query string cleanly", async () => {
    vi.mocked(tenantRequest).mockResolvedValueOnce({ success: true, message: "ok", data: [] });
    await listPrivateAssets(auth, {
      page: 2,
      per_page: 24,
      asset_kinds: ["CASH_RECEIPT", "PAYMENT_PROOF"],
      search: "oven",
    });
    expect(tenantRequest).toHaveBeenCalledWith(
      "/assets?page=2&per_page=24&asset_kinds=CASH_RECEIPT%2CPAYMENT_PROOF&search=oven",
      { method: "GET" },
      auth,
    );
  });
});
