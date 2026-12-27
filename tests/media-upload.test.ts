import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updateInventoryItem } from "../src/lib/f3-api";
import { mimeToPublicImageExt, uploadPublicImage } from "../src/lib/media-api";

const AUTH = { token: "tok-test-123", tenantId: "tenant-uuid-1" };

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test.local/api/v1");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("media-api public image upload", () => {
  it("maps allowed image MIME types and rejects unsupported formats", () => {
    expect(mimeToPublicImageExt("image/jpeg")).toBe("jpg");
    expect(mimeToPublicImageExt("image/jpg")).toBe("jpg");
    expect(mimeToPublicImageExt("image/png")).toBe("png");
    expect(mimeToPublicImageExt("image/webp")).toBe("webp");
    expect(() => mimeToPublicImageExt("image/svg+xml")).toThrow();
    expect(() => mimeToPublicImageExt("application/pdf")).toThrow();
  });

  it("rejects empty or oversized files (>5MB) before calling API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const empty = new File([], "empty.png", { type: "image/png" });
    await expect(uploadPublicImage(AUTH, empty)).rejects.toThrow("5 MB");

    const huge = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "huge.png", { type: "image/png" });
    await expect(uploadPublicImage(AUTH, huge)).rejects.toThrow("5 MB");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requests presigned URL then PUTs raw bytes to storage and returns publicUrl", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            asset_id: "asset-uuid-99",
            bucket: "craftelist-public-media",
            object_key: "public/tenant-uuid-1/asset-uuid-99.webp",
            upload_url: "http://localhost:9010/craftelist-public-media/public/tenant-uuid-1/asset-uuid-99.webp?X-Amz-Signature=abc",
            public_url: "http://localhost:9010/craftelist-public-media/public/tenant-uuid-1/asset-uuid-99.webp",
            expires_in_seconds: 300,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    let capturedMethod = "";
    let capturedUrl = "";
    let capturedContentType = "";
    let capturedBody: unknown = null;

    class MockXHR {
      status = 200;
      upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = {
        onprogress: null,
      };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      open(method: string, url: string) {
        capturedMethod = method;
        capturedUrl = url;
      }
      setRequestHeader(key: string, val: string) {
        if (key.toLowerCase() === "content-type") capturedContentType = val;
      }
      send(body: unknown) {
        capturedBody = body;
        this.upload.onprogress?.({ lengthComputable: true, loaded: 4, total: 4 });
        this.onload?.();
      }
    }
    vi.stubGlobal("XMLHttpRequest", MockXHR);

    const file = new File([new Uint8Array([1, 2, 3, 4])], "tepung.webp", { type: "image/webp" });
    const progress: number[] = [];
    const res = await uploadPublicImage(AUTH, file, "PRODUCT_IMAGE", (p) => progress.push(p));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [reqUrl, reqInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(reqUrl.endsWith("/media/upload-url")).toBe(true);
    expect(JSON.parse(String(reqInit.body))).toEqual({
      media_kind: "PRODUCT_IMAGE",
      ext: "webp",
      mime_type: "image/webp",
      size_bytes: 4,
      sha256_hex: "9f64a747e1b97f131fabb6b447296c9b6f0201e79fb3c5356e6c77e89b6a806a",
      title: "tepung.webp",
    });
    expect(capturedMethod).toBe("PUT");
    expect(capturedUrl).toContain("X-Amz-Signature=abc");
    expect(capturedContentType).toBe("image/webp");
    expect(capturedBody).toBe(file);
    expect(progress[progress.length - 1]).toBe(100);
    expect(res).toEqual({
      id: "asset-uuid-99",
      url: "http://localhost:9010/craftelist-public-media/public/tenant-uuid-1/asset-uuid-99.webp",
      title: "tepung.webp",
      mimeType: "image/webp",
      sizeBytes: 4,
    });
  });

  it("throws honest error when presigned PUT fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            message: "ok",
            data: {
              asset_id: "asset-uuid-err",
              bucket: "craftelist-public-media",
              object_key: "public/a/b.png",
              upload_url: "http://localhost:9010/upload",
              public_url: "http://localhost:9010/public",
              expires_in_seconds: 300,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    class FailXHR {
      status = 403;
      upload = { onprogress: null };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      open() {}
      setRequestHeader() {}
      send() {
        this.onload?.();
      }
    }
    vi.stubGlobal("XMLHttpRequest", FailXHR);

    const file = new File([new Uint8Array([1, 2])], "bad.png", { type: "image/png" });
    await expect(uploadPublicImage(AUTH, file)).rejects.toThrow("HTTP 403");
  });

  it("passes image_asset_id and clear_image explicitly on updateInventoryItem", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, message: "ok", data: { id: "item-1" } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await updateInventoryItem(AUTH, "item-1", {
      sku_code: "BHN-01",
      name: "Tepung",
      item_type: "RAW_MATERIAL",
      category_id: "cat-1",
      base_unit_id: "unit-1",
      reference_unit_cost: "15",
      image_asset_id: null,
      clear_image: true,
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.image_asset_id).toBeNull();
    expect(body.clear_image).toBe(true);
  });
});
