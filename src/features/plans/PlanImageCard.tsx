"use client";

import { useCallback } from "react";
import { SurfaceCard } from "@craftelist/ui/primitives";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import type { TenantAuthOptions } from "@/lib/api-client";
import { ALLOWED_PUBLIC_IMAGE_MIMES, uploadPublicImage } from "@/lib/media-api";

interface PlanImageCardProps {
  auth: TenantAuthOptions;
  planName: string;
  imageAssetId: string | null;
  imageUrl: string | null;
  disabled?: boolean;
  onUploaded: (asset: { id: string; url: string }) => void;
  onRemove: () => void;
}

/**
 * Reusable Product Studio photo uploader wrapping `TenantImageUploadField` (`@incodiy/cavadia`).
 * Previews live on the Studio Canvas card and carries over automatically on Launch.
 */
export function PlanImageCard({
  auth,
  planName,
  imageAssetId,
  imageUrl,
  disabled = false,
  onUploaded,
  onRemove,
}: PlanImageCardProps) {
  const handleUpload = useCallback(
    (file: File, onProgress?: (percent: number) => void) =>
      uploadPublicImage(auth, file, "PRODUCT_IMAGE", onProgress),
    [auth],
  );

  return (
    <SurfaceCard className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">
            Foto Produk R&amp;D (Opsional)
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Langsung tampil di kartu pratinjau sebelah kanan dan otomatis dipakai saat diluncurkan ke Katalog Aktif.
          </p>
        </div>
        <span className="rounded-lg bg-[var(--surface-elevated)] px-2 py-1 text-[10px] font-medium text-[var(--text-muted)]">
          JPEG / PNG / WebP · Maks 5 MB
        </span>
      </div>

      <TenantImageUploadField
        auth={auth}
        mediaKind="PRODUCT_IMAGE"
        selectedAssetId={imageAssetId}
        visibility="public_media_assets"
        valueUrl={imageUrl}
        valueLabel={planName.trim() || "Foto rencana produk"}
        helperText="Disimpan ke penyimpanan publik tenant via @incodiy/cavadia."
        maxFileSizeMB={5}
        allowedMimeTypes={[...ALLOWED_PUBLIC_IMAGE_MIMES]}
        disabled={disabled}
        onUpload={handleUpload}
        onUploaded={(res) => onUploaded({ id: res.id, url: res.url })}
        onRemove={imageAssetId || imageUrl ? onRemove : undefined}
      />
    </SurfaceCard>
  );
}
