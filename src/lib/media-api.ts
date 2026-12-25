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

export function requestPublicMediaUploadUrl(
  auth: TenantAuthOptions,
  payload: {
    media_kind: PublicMediaKind;
    ext: "jpg" | "png" | "webp";
    mime_type: string;
    size_bytes: number;
  },
) {
  return tenantRequest<PresignedUploadResponse>(
    "/media/upload-url",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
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

/**
 * Reusable 2-step public image upload (presigned URL -> direct S3/MinIO PUT).
 * Zero mock/fallback: throws honest Indonesian error if validation, API, or PUT fails.
 */
export async function uploadPublicImage(
  auth: TenantAuthOptions,
  file: File,
  mediaKind: PublicMediaKind = "PRODUCT_IMAGE",
  onProgress?: (percent: number) => void,
): Promise<CraftMediaUploadResult> {
  const ext = mimeToPublicImageExt(file.type);
  if (file.size <= 0 || file.size > MAX_PUBLIC_IMAGE_BYTES) {
    throw new Error("Ukuran foto maksimal 5 MB.");
  }

  onProgress?.(5);
  const presign = await requestPublicMediaUploadUrl(auth, {
    media_kind: mediaKind,
    ext,
    mime_type: file.type.trim().toLowerCase(),
    size_bytes: file.size,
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
