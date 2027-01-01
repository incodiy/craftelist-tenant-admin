"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CraftMediaProvider,
  CraftSingleImageUpload,
  type CraftMediaUploadResult,
} from "@craftelist/ui/media";
import { ErrorState, ExternalLink, Layers, StatusBadge } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  getPrivateAssetSignedUrl,
  listPrivateAssets,
  uploadPrivateAssetToStorage,
  type PrivateAssetKind,
} from "@/lib/private-assets-api";

const CraftMediaPickerModal = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftMediaPickerModal),
  { ssr: false },
);

const DEFAULT_PRIVATE_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export interface PrivateAssetUploadFieldProps {
  auth: TenantAuthOptions;
  uploadKind: PrivateAssetKind;
  assetKinds?: PrivateAssetKind[];
  selectedAssetId: string | null;
  valueLabel?: string;
  helperText?: string;
  maxFileSizeMB?: number;
  allowedMimeTypes?: string[];
  disabled?: boolean;
  onSelected: (result: CraftMediaUploadResult) => void;
  onRemove: () => void;
  onError?: (message: string) => void;
}

/**
 * DRY tenant-aware private asset upload + role-scoped gallery picker (`INV-04`, `ADR-016`).
 * Reuses `@craftelist/ui/media` `CraftSingleImageUpload` and `CraftMediaPickerModal`
 * backed strictly by `GET /api/v1/assets` (short-lived Signed URLs <= 5 min).
 */
export function PrivateAssetUploadField({
  auth,
  uploadKind,
  assetKinds,
  selectedAssetId,
  valueLabel = "Lampiran Privat",
  helperText = "Disimpan privat (maks. 5 MB) — hanya via Signed URL <= 5 menit.",
  maxFileSizeMB = 5,
  allowedMimeTypes = DEFAULT_PRIVATE_MIMES,
  disabled = false,
  onSelected,
  onRemove,
  onError,
}: PrivateAssetUploadFieldProps) {
  const qc = useQueryClient();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [openingPreview, setOpeningPreview] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);

  const canQuery = Boolean(auth.token && auth.tenantId);
  const effectiveKinds = assetKinds ?? [uploadKind];

  const libraryQ = useQuery({
    queryKey: ["tenant", "private-asset-picker", auth.tenantId, effectiveKinds.join(",")],
    queryFn: () =>
      listPrivateAssets(auth, {
        page: 1,
        per_page: 100,
        asset_kinds: effectiveKinds,
      }),
    enabled: pickerOpen && canQuery,
    staleTime: 15_000,
  });

  const pickerItems = useMemo(
    () =>
      (libraryQ.data?.data ?? []).map((a) => ({
        id: a.id,
        url: a.signed_url,
        title: a.label,
        mimeType: a.mime_type ?? undefined,
        sizeBytes: a.size_bytes ?? undefined,
        category: a.category_label,
        createdAt: a.created_at,
      })),
    [libraryQ.data],
  );

  async function handleUploadFile(file: File): Promise<CraftMediaUploadResult> {
    setUploading(true);
    try {
      const { assetId, mime } = await uploadPrivateAssetToStorage(auth, file, uploadKind);
      void qc.invalidateQueries({ queryKey: ["tenant", "private-asset-picker", auth.tenantId] });
      return { id: assetId, url: "", title: file.name, mimeType: mime, sizeBytes: file.size };
    } finally {
      setUploading(false);
    }
  }

  async function handleOpenSignedPreview() {
    if (!selectedAssetId) return;
    setOpeningPreview(true);
    try {
      const res = await getPrivateAssetSignedUrl(auth, selectedAssetId);
      window.open(res.data.signed_url, "_blank", "noopener,noreferrer");
    } catch (e) {
      onError?.(e instanceof Error ? e.message : "Gagal membuka berkas lampiran privat.");
    } finally {
      setOpeningPreview(false);
    }
  }

  const cavadiaConfig = useMemo(
    () => ({
      locale: "id",
      customUpload: async (file: File) => {
        const res = await handleUploadFile(file);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [auth.tenantId, auth.token, uploadKind],
  );

  return (
    <div className="space-y-2">
      {selectedAssetId ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--success)]/40 bg-[var(--success-bg)]/30 px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <StatusBadge label="Lampiran privat terhubung" tone="success" />
            {selectedLabel ? (
              <span className="truncate font-medium text-[var(--text)]">{selectedLabel}</span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={openingPreview || disabled}
              onClick={() => void handleOpenSignedPreview()}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[var(--primary)] hover:underline disabled:opacity-50"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              {openingPreview ? "Membuka..." : "Lihat Berkas"}
            </button>
            {canQuery ? (
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => setPickerOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[var(--text)] hover:text-[var(--primary)] disabled:opacity-50"
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Ganti dari Galeri
              </button>
            ) : null}
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => {
                setSelectedLabel(null);
                onRemove();
              }}
              className="cursor-pointer font-semibold text-[var(--danger-fg)] hover:underline disabled:opacity-50"
            >
              Hapus Lampiran
            </button>
          </div>
        </div>
      ) : (
        <CraftSingleImageUpload
          visibility="private_assets"
          valueLabel={valueLabel}
          helperText={helperText}
          maxFileSizeMB={maxFileSizeMB}
          allowedMimeTypes={allowedMimeTypes}
          stripExif={false}
          optimizeWebP={false}
          enableImageStudio={false}
          disabled={disabled || uploading || !canQuery}
          onUpload={handleUploadFile}
          onUploaded={(res) => {
            setSelectedLabel(res.title ?? null);
            onSelected(res);
          }}
        />
      )}

      {!selectedAssetId && canQuery ? (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => setPickerOpen(true)}
            className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text-muted)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-50"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Pilih dari Galeri Privat
          </button>
        </div>
      ) : null}

      {pickerOpen && libraryQ.isError ? (
        <ErrorState
          message={libraryQ.error instanceof Error ? libraryQ.error.message : "Gagal memuat galeri aset privat."}
          onRetry={() => void libraryQ.refetch()}
        />
      ) : null}

      {pickerOpen && !libraryQ.isError ? (
        <CraftMediaProvider config={cavadiaConfig}>
          <CraftMediaPickerModal
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            multiple={false}
            selectedIds={selectedAssetId ? [selectedAssetId] : []}
            items={pickerItems}
            filterType="all"
            layout="extended"
            title="Pilih dari Galeri Aset Privat"
            description="Menampilkan berkas privat sesuai hak akses peran akun Anda (Signed URL ≤ 5 mnt)."
            locale="id"
            onSelect={(selected) => {
              const item = Array.isArray(selected) ? selected[0] : selected;
              if (!item) return;
              setSelectedLabel(item.title ?? null);
              onSelected({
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
