"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CraftMediaProvider,
  CraftSingleImageUpload,
  type CraftSingleImageUploadProps,
} from "@craftelist/ui/media";
import { Layers } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  checkDuplicatePublicMedia,
  computeFileSha256Hex,
  listPublicMedia,
  type PublicMediaAssetDto,
  type PublicMediaKind,
} from "@/lib/media-api";

const CraftMediaPickerModal = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftMediaPickerModal),
  { ssr: false },
);

export interface TenantImageUploadFieldProps extends CraftSingleImageUploadProps {
  auth: TenantAuthOptions;
  mediaKind?: PublicMediaKind;
  selectedAssetId?: string | null;
}

/**
 * DRY tenant-aware wrapper combining:
 * - `@craftelist/ui/media` `CraftSingleImageUpload` (EXIF strip, WebP, ImageStudio crop/watermark)
 * - Live SHA-256 duplicate notice (reuses existing DB asset instead of re-uploading)
 * - `@incodiy/cavadia` `CraftMediaPickerModal` ("Pilih dari Galeri") backed by `GET /api/v1/media`
 */
export function TenantImageUploadField({
  auth,
  mediaKind,
  selectedAssetId,
  onUpload,
  onUploaded,
  ...rest
}: TenantImageUploadFieldProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dupMatch, setDupMatch] = useState<PublicMediaAssetDto | null>(null);

  const canUseLibrary = Boolean(auth.token && auth.tenantId);

  const libraryQ = useQuery({
    queryKey: ["tenant", "media-picker", auth.tenantId, mediaKind ?? "ALL"],
    queryFn: () =>
      listPublicMedia(auth, {
        page: 1,
        perPage: 100,
        mediaKind,
      }),
    enabled: pickerOpen && canUseLibrary,
  });

  const pickerItems = useMemo(
    () =>
      (libraryQ.data?.data ?? []).map((a) => ({
        id: a.id,
        url: a.public_url,
        title: a.title || a.media_kind,
        mimeType: a.mime_type ?? undefined,
        sizeBytes: a.size_bytes ?? undefined,
        category: a.category ?? undefined,
        createdAt: a.created_at,
      })),
    [libraryQ.data],
  );

  const cavadiaConfig = useMemo(
    () => ({
      locale: "id",
      customUpload: async (file: File, onProgress?: (pct: number) => void) => {
        const res = await onUpload(file, onProgress);
        return {
          success: true,
          item: {
            id: res.id,
            url: res.url,
            title: res.title ?? file.name,
            mimeType: res.mimeType ?? file.type,
            sizeBytes: res.sizeBytes ?? file.size,
          },
        };
      },
    }),
    [onUpload],
  );

  return (
    <div className="space-y-2">
      <CraftSingleImageUpload
        {...rest}
        onUpload={async (file, onProgress) => {
          setDupMatch(null);
          if (canUseLibrary) {
            try {
              const sha = await computeFileSha256Hex(file);
              if (sha) {
                const dup = await checkDuplicatePublicMedia(auth, sha);
                if (dup.data.duplicate && dup.data.matches[0]) {
                  setDupMatch(dup.data.matches[0]);
                }
              }
            } catch {
              // Non-blocking check; proceed with normal upload if dedup check fails.
            }
          }
          return onUpload(file, onProgress);
        }}
        onUploaded={onUploaded}
      />

      {dupMatch ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/40 px-3 py-2 text-xs text-[var(--warning-fg)]">
          <span>
            Gambar identik sudah ada di galeri: <strong>{dupMatch.title || "Tanpa Judul"}</strong>.
          </span>
          <button
            type="button"
            onClick={() => {
              onUploaded({
                id: dupMatch.id,
                url: dupMatch.public_url,
                title: dupMatch.title ?? undefined,
                mimeType: dupMatch.mime_type ?? undefined,
                sizeBytes: dupMatch.size_bytes ?? undefined,
              });
              setDupMatch(null);
            }}
            className="cursor-pointer rounded-lg border border-[var(--warning)]/50 bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--primary)]"
          >
            Pakai Aset Lama
          </button>
        </div>
      ) : null}

      {canUseLibrary ? (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={rest.disabled}
            onClick={() => setPickerOpen(true)}
            className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text-muted)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-50"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Pilih dari Galeri
          </button>
        </div>
      ) : null}

      {pickerOpen ? (
        <CraftMediaProvider config={cavadiaConfig}>
          <CraftMediaPickerModal
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            multiple={false}
            selectedIds={selectedAssetId ? [selectedAssetId] : []}
            items={pickerItems}
            filterType="image"
            layout="extended"
            title="Pilih dari Galeri Media Tenant"
            description="Gunakan kembali aset publik milik toko Anda."
            locale="id"
            onSelect={(selected) => {
              const item = Array.isArray(selected) ? selected[0] : selected;
              if (!item) return;
              setDupMatch(null);
              onUploaded({
                id: item.id,
                url: item.url,
                title: item.title,
                mimeType: item.mimeType,
                sizeBytes: item.sizeBytes,
              });
              setPickerOpen(false);
            }}
          />
        </CraftMediaProvider>
      ) : null}
    </div>
  );
}
