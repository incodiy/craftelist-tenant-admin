import { tenantRequest, type TenantAuthOptions } from "./api-client";
import type { components } from "@/types/api";

export type PrivateAssetKind = "CASH_RECEIPT" | "PAYMENT_PROOF" | "INVOICE_PDF";
export type PrivateAssetLibraryItemDto = components["schemas"]["PrivateAssetLibraryItemDto"];

export interface ListPrivateAssetsParams {
  page?: number;
  per_page?: number;
  asset_kinds?: PrivateAssetKind[];
  search?: string;
}

const MAX_PRIVATE_ASSET_BYTES = 5 * 1024 * 1024;

function resolvePrivateExtAndMime(file: File): { ext: string; mime: string } {
  const rawMime = file.type.trim().toLowerCase();
  const rawExt = (file.name.split(".").pop() ?? "").trim().toLowerCase();
  if (rawMime === "application/pdf" || rawExt === "pdf") {
    return { ext: "pdf", mime: "application/pdf" };
  }
  if (rawMime === "image/png" || rawExt === "png") {
    return { ext: "png", mime: "image/png" };
  }
  if (rawMime === "image/webp" || rawExt === "webp") {
    return { ext: "webp", mime: "image/webp" };
  }
  if (rawMime === "image/jpeg" || rawMime === "image/jpg" || rawExt === "jpg" || rawExt === "jpeg") {
    return { ext: rawExt === "jpeg" ? "jpeg" : "jpg", mime: "image/jpeg" };
  }
  throw new Error("Format berkas harus JPEG, PNG, WebP, atau PDF.");
}

export function listPrivateAssets(
  auth: TenantAuthOptions,
  params: ListPrivateAssetsParams = {},
) {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.per_page) qs.set("per_page", String(params.per_page));
  if (params.asset_kinds && params.asset_kinds.length > 0) {
    qs.set("asset_kinds", params.asset_kinds.join(","));
  }
  if (params.search?.trim()) qs.set("search", params.search.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return tenantRequest<PrivateAssetLibraryItemDto[]>(
    `/assets${suffix}`,
    { method: "GET" },
    auth,
  );
}

export function getPrivateAssetSignedUrl(auth: TenantAuthOptions, assetId: string) {
  return tenantRequest<{ asset_id: string; signed_url: string; expires_in_seconds: number }>(
    `/assets/${assetId}/signed-url`,
    { method: "GET" },
    auth,
  );
}

/**
 * Single DRY 2-step private asset upload calling `POST /api/v1/assets/upload-url`
 * followed by direct pre-signed S3/MinIO PUT (`INV-04`, zero public exposure).
 */
export async function uploadPrivateAssetToStorage(
  auth: TenantAuthOptions,
  file: File,
  assetKind: PrivateAssetKind,
): Promise<{ assetId: string; ext: string; mime: string }> {
  if (file.size <= 0 || file.size > MAX_PRIVATE_ASSET_BYTES) {
    throw new Error("Ukuran berkas privat harus antara 1 byte dan 5 MB.");
  }
  const { ext, mime } = resolvePrivateExtAndMime(file);
  const presign = await tenantRequest<{ asset_id: string; upload_url: string }>(
    "/assets/upload-url",
    {
      method: "POST",
      body: JSON.stringify({
        asset_kind: assetKind,
        ext,
        mime_type: mime,
        size_bytes: file.size,
      }),
    },
    auth,
  );
  const putRes = await fetch(presign.data.upload_url, {
    method: "PUT",
    headers: { "Content-Type": mime },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error(`Gagal mengunggah berkas ke penyimpanan privat (HTTP ${putRes.status}).`);
  }
  return { assetId: presign.data.asset_id, ext, mime };
}
