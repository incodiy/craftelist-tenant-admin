import type { CraftMediaUploadResult } from "@craftelist/ui/media";
import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type PublicMediaKind =
  | "PRODUCT_IMAGE"
  | "TENANT_LOGO"
  | "STOREFRONT_BANNER"
  | "STATIC_QRIS"
  | "BRAND_VIDEO"
  | "BRAND_AUDIO"
  | "BRAND_DOCUMENT"
  | "VECTOR_SVG";

export const ALLOWED_PUBLIC_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_MEDIA_MIMES_BY_KIND: Record<PublicMediaKind, readonly string[]> = {
  PRODUCT_IMAGE: ["image/jpeg", "image/png", "image/webp"],
  TENANT_LOGO: ["image/jpeg", "image/png", "image/webp"],
  STOREFRONT_BANNER: ["image/jpeg", "image/png", "image/webp"],
  STATIC_QRIS: ["image/jpeg", "image/png", "image/webp"],
  VECTOR_SVG: ["image/svg+xml"],
  BRAND_VIDEO: ["video/mp4", "video/webm"],
  BRAND_AUDIO: ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/ogg"],
  BRAND_DOCUMENT: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
};

export const PUBLIC_MEDIA_KIND_LABELS: Record<PublicMediaKind, string> = {
  PRODUCT_IMAGE: "Produk & Bahan",
  TENANT_LOGO: "Logo Brand",
  STOREFRONT_BANNER: "Banner Toko",
  STATIC_QRIS: "QRIS Statis",
  VECTOR_SVG: "SVG Vektor",
  BRAND_VIDEO: "Video",
  BRAND_AUDIO: "Audio",
  BRAND_DOCUMENT: "Dokumen",
};

export const MAX_PUBLIC_IMAGE_BYTES = 5 * 1024 * 1024;

export interface IngestRemoteMediaResponse {
  id: string;
  media_kind: PublicMediaKind;
  public_url: string;
  mime_type: string;
  size_bytes: number;
  sha256_hex: string;
  title?: string | null;
  category?: string | null;
  duplicate_existing_id?: string | null;
}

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

export function mimeToPublicMediaExt(mimeType: string, filename?: string): string {
  const normalized = mimeType.trim().toLowerCase();
  if (normalized === "image/jpeg" || normalized === "image/jpg") return "jpg";
  if (normalized === "image/png") return "png";
  if (normalized === "image/webp") return "webp";
  if (normalized === "image/svg+xml") return "svg";
  if (normalized === "video/mp4") return "mp4";
  if (normalized === "video/webm") return "webm";
  if (normalized === "audio/mpeg" || normalized === "audio/mp3") return "mp3";
  if (normalized === "audio/wav" || normalized === "audio/x-wav") return "wav";
  if (normalized === "audio/ogg") return "ogg";
  if (normalized === "application/pdf") return "pdf";
  if (
    normalized ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  const ext = filename?.split(".").pop()?.toLowerCase();
  if (ext === "svg" || ext === "mp4" || ext === "webm" || ext === "mp3" || ext === "wav" || ext === "ogg" || ext === "pdf" || ext === "docx") {
    return ext;
  }
  throw new Error("Format file media tidak didukung.");
}

export function inferPublicMediaKind(mimeType: string, filename?: string): PublicMediaKind {
  const m = mimeType.trim().toLowerCase();
  const ext = filename?.split(".").pop()?.toLowerCase();
  if (m === "image/svg+xml" || ext === "svg") return "VECTOR_SVG";
  if (m.startsWith("video/") || ext === "mp4" || ext === "webm") return "BRAND_VIDEO";
  if (m.startsWith("audio/") || ext === "mp3" || ext === "wav" || ext === "ogg") return "BRAND_AUDIO";
  if (
    m === "application/pdf" ||
    m === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ext === "pdf" ||
    ext === "docx"
  ) {
    return "BRAND_DOCUMENT";
  }
  return "PRODUCT_IMAGE";
}

export function requestPublicMediaUploadUrl(
  auth: TenantAuthOptions,
  payload: {
    media_kind: PublicMediaKind;
    ext: string;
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

export function ingestRemoteMedia(
  auth: TenantAuthOptions,
  payload: {
    url: string;
    media_kind?: PublicMediaKind;
    title?: string;
    category?: string;
  },
) {
  return tenantRequest<IngestRemoteMediaResponse>(
    "/media/ingest-url",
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

/**
 * Uploads any whitelisted Wave 4 media kind (image, sanitized SVG, video, audio, PDF/DOCX).
 * Enforces <= 5 MB cap and sanitizes SVG content client-side before upload (defense-in-depth).
 */
export async function uploadPublicMediaFile(
  auth: TenantAuthOptions,
  rawFile: File,
  mediaKind?: PublicMediaKind,
  onProgress?: (percent: number) => void,
  meta?: { title?: string; category?: string },
): Promise<CraftMediaUploadResult> {
  const kind = mediaKind ?? inferPublicMediaKind(rawFile.type, rawFile.name);
  if (kind === "PRODUCT_IMAGE" || kind === "TENANT_LOGO" || kind === "STOREFRONT_BANNER" || kind === "STATIC_QRIS") {
    return uploadPublicImage(auth, rawFile, kind, onProgress, meta);
  }
  const ext = mimeToPublicMediaExt(rawFile.type, rawFile.name);
  const mime = rawFile.type?.trim().toLowerCase() || (ext === "svg" ? "image/svg+xml" : ext === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : ext === "pdf" ? "application/pdf" : ext === "mp4" ? "video/mp4" : ext === "webm" ? "video/webm" : ext === "mp3" ? "audio/mpeg" : ext === "wav" ? "audio/wav" : "audio/ogg");

  let file = rawFile;
  if (kind === "VECTOR_SVG") {
    const { sanitizeSvg } = await import("@craftelist/ui/media");
    const cleanText = sanitizeSvg(await rawFile.text());
    if (!cleanText || !cleanText.toLowerCase().includes("<svg")) {
      throw new Error("File SVG tidak valid atau diblokir oleh filter keamanan.");
    }
    file = new File([cleanText], rawFile.name, { type: "image/svg+xml", lastModified: Date.now() });
  }
  if (file.size <= 0 || file.size > MAX_PUBLIC_IMAGE_BYTES) {
    throw new Error("Ukuran file media maksimal 5 MB.");
  }
  onProgress?.(5);
  const sha256_hex = await computeFileSha256Hex(file);
  const presign = await requestPublicMediaUploadUrl(auth, {
    media_kind: kind,
    ext,
    mime_type: mime,
    size_bytes: file.size,
    sha256_hex,
    title: meta?.title ?? file.name,
    category: meta?.category,
  });
  const { asset_id, upload_url, public_url } = presign.data;
  if (!asset_id || !upload_url || !public_url) {
    throw new Error("Respon URL upload media dari server tidak lengkap.");
  }
  await putFileToPresignedUrl(upload_url, file, (pct) => {
    onProgress?.(Math.min(100, Math.max(10, Math.round(10 + pct * 0.9))));
  });
  return { id: asset_id, url: public_url, title: file.name, mimeType: mime, sizeBytes: file.size };
}
