import type { CraftMediaUploadResult } from "@craftelist/ui/media";
import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type PublicMediaKind = "PRODUCT_IMAGE" | "TENANT_LOGO" | "STATIC_QRIS";

export const ALLOWED_PUBLIC_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_PUBLIC_IMAGE_BYTES = 5 * 1024 * 1024;

export interface PresignedUploadResponse {
  asset_id: string;
  bucket: string;
  object_key: string;
  upload_url: string;
  public_url?: string | null;
  expires_in_seconds: number;
}

export function mimeToPublicImageExt(mimeType: string): "jpg" | "png" | "webp" {
  const normalized = mimeType.trim().toLowerCase();
  if (normalized === "image/jpeg" || normalized === "image/jpg") return "jpg";
  if (normalized === "image/png") return "png";
  if (normalized === "image/webp") return "webp";
  throw new Error("Format gambar harus JPEG, PNG, atau WebP.");
}

export interface PublicMediaAssetDto {
  id: string;
  media_kind: PublicMediaKind;
  public_url: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  sha256_hex?: string | null;
  title?: string | null;
  alt_text?: string | null;
  category?: string | null;
  usage_count: number;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface AssetUsageDto {
  entity_type: string;
  entity_id: string;
  entity_title: string;
  entity_url: string;
  reference_field: string;
}

export interface DuplicateCheckDto {
  duplicate: boolean;
  matches: PublicMediaAssetDto[];
}

export function requestPublicMediaUploadUrl(
  auth: TenantAuthOptions,
  payload: {
    media_kind: PublicMediaKind;
    ext: "jpg" | "png" | "webp";
    mime_type: string;
    size_bytes: number;
    sha256_hex?: string;
    title?: string;
    category?: string;
  },
) {
  return tenantRequest<PresignedUploadResponse>(
    "/media/upload-url",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function listPublicMedia(
  auth: TenantAuthOptions,
  params: {
    page?: number;
    perPage?: number;
    mediaKind?: PublicMediaKind;
    category?: string;
    search?: string;
    trashed?: boolean;
  } = {},
) {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.perPage) qs.set("per_page", String(params.perPage));
  if (params.mediaKind) qs.set("media_kind", params.mediaKind);
  if (params.category?.trim()) qs.set("category", params.category.trim());
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.trashed) qs.set("trashed", "true");
  const query = qs.toString();
  return tenantRequest<PublicMediaAssetDto[]>(
    `/media${query ? `?${query}` : ""}`,
    { method: "GET" },
    auth,
  );
}

export function checkDuplicatePublicMedia(auth: TenantAuthOptions, sha256: string) {
  return tenantRequest<DuplicateCheckDto>(
    `/media/check-duplicate?sha256=${encodeURIComponent(sha256)}`,
    { method: "GET" },
    auth,
  );
}

export function updatePublicMedia(
  auth: TenantAuthOptions,
  assetId: string,
  payload: { title?: string; alt_text?: string; category?: string; clear_category?: boolean },
) {
  return tenantRequest<PublicMediaAssetDto>(
    `/media/${assetId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function getPublicMediaUsage(auth: TenantAuthOptions, assetId: string) {
  return tenantRequest<AssetUsageDto[]>(`/media/${assetId}/usage`, { method: "GET" }, auth);
}

export function deletePublicMedia(auth: TenantAuthOptions, assetId: string) {
  return tenantRequest<{ deleted: boolean }>(`/media/${assetId}`, { method: "DELETE" }, auth);
}

export function restorePublicMedia(auth: TenantAuthOptions, assetId: string) {
  return tenantRequest<PublicMediaAssetDto>(`/media/${assetId}/restore`, { method: "POST" }, auth);
}

function putFileToPresignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", file.type);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Upload ke penyimpanan gagal (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Koneksi ke penyimpanan foto gagal. Pastikan layanan penyimpanan aktif dan coba lagi.",
        ),
      );
    };

    xhr.send(file);
  });
}

export async function computeFileSha256Hex(file: File): Promise<string | undefined> {
  try {
    if (typeof crypto === "undefined" || !crypto.subtle) return undefined;
    const buf = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return undefined;
  }
}

/**
 * Reusable 2-step public image upload (presigned URL -> direct S3/MinIO PUT).
 * Zero mock/fallback: throws honest Indonesian error if validation, API, or PUT fails.
 */
export async function uploadPublicImage(
  auth: TenantAuthOptions,
  file: File,
  mediaKind: PublicMediaKind = "PRODUCT_IMAGE",
  onProgress?: (percent: number) => void,
  meta?: { title?: string; category?: string },
): Promise<CraftMediaUploadResult> {
  const ext = mimeToPublicImageExt(file.type);
  if (file.size <= 0 || file.size > MAX_PUBLIC_IMAGE_BYTES) {
    throw new Error("Ukuran foto maksimal 5 MB.");
  }

  onProgress?.(5);
  const sha256_hex = await computeFileSha256Hex(file);
  const presign = await requestPublicMediaUploadUrl(auth, {
    media_kind: mediaKind,
    ext,
    mime_type: file.type.trim().toLowerCase(),
    size_bytes: file.size,
    sha256_hex,
    title: meta?.title ?? file.name,
    category: meta?.category,
  });

  const { asset_id, upload_url, public_url } = presign.data;
  if (!asset_id || !upload_url || !public_url) {
    throw new Error("Respon URL upload foto dari server tidak lengkap.");
  }

  await putFileToPresignedUrl(upload_url, file, (pct) => {
    const mapped = Math.min(100, Math.max(10, Math.round(10 + pct * 0.9)));
    onProgress?.(mapped);
  });

  return {
    id: asset_id,
    url: public_url,
    title: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
  };
}
