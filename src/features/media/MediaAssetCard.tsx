"use client";

import {
  Eye,
  FileText,
  Film,
  Music,
  Pencil,
  RotateCcw,
  Trash2,
} from "@craftelist/ui/primitives";
import {
  PUBLIC_MEDIA_KIND_LABELS,
  type PublicMediaAssetDto,
  type PublicMediaKind,
} from "@/lib/media-api";
import type { TenantAuthOptions } from "@/lib/api-client";
import { MediaVersionButton } from "./MediaVersionButton";

export function isRasterMediaKind(kind: PublicMediaKind): boolean {
  return kind === "PRODUCT_IMAGE" || kind === "TENANT_LOGO" || kind === "STATIC_QRIS";
}

function formatBytes(n?: number | null): string {
  if (!n || n <= 0) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function displayAssetTitle(asset: PublicMediaAssetDto): string {
  if (asset.title?.trim()) return asset.title.trim();
  const tail = asset.public_url.split("/").pop()?.split("?")[0];
  if (tail && tail.length > 0) {
    return tail.length > 22 ? `${tail.slice(0, 8)}…${tail.slice(-10)}` : tail;
  }
  return "Tanpa Judul";
}

function AssetThumbnail({ asset }: { asset: PublicMediaAssetDto }) {
  if (isRasterMediaKind(asset.media_kind) || asset.media_kind === "VECTOR_SVG") {
    const isContain =
      asset.media_kind === "VECTOR_SVG" ||
      asset.media_kind === "TENANT_LOGO" ||
      asset.media_kind === "STATIC_QRIS";
    return (
      <div
        className={`flex h-full w-full items-center justify-center ${
          asset.media_kind === "STATIC_QRIS" ? "bg-white p-3" : isContain ? "p-3" : ""
        }`}
      >
        <img
          src={asset.public_url}
          alt={asset.alt_text || displayAssetTitle(asset)}
          className={`h-full w-full ${isContain ? "object-contain" : "object-cover"}`}
        />
      </div>
    );
  }
  const Icon =
    asset.media_kind === "BRAND_VIDEO"
      ? Film
      : asset.media_kind === "BRAND_AUDIO"
        ? Music
        : FileText;
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[var(--text-muted)]">
      <Icon className="h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
      <span className="text-[11px] font-semibold uppercase tracking-wide">
        {asset.mime_type?.split("/").pop() || PUBLIC_MEDIA_KIND_LABELS[asset.media_kind]}
      </span>
    </div>
  );
}

interface MediaAssetCardProps {
  asset: PublicMediaAssetDto;
  auth: TenantAuthOptions;
  tab: "active" | "trash";
  checked: boolean;
  restoring: boolean;
  onToggleSelect: () => void;
  onOpenUsage: () => void;
  onOpenPreview: () => void;
  onOpenEdit: () => void;
  onOpenDelete: () => void;
  onRestore: () => void;
  onFeedback: (msg: { kind: "success" | "error"; text: string }) => void;
}

export function MediaAssetCard({
  asset,
  auth,
  tab,
  checked,
  restoring,
  onToggleSelect,
  onOpenUsage,
  onOpenPreview,
  onOpenEdit,
  onOpenDelete,
  onRestore,
  onFeedback,
}: MediaAssetCardProps) {
  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border bg-[var(--surface)] transition ${
        checked ? "border-[var(--primary)] ring-1 ring-[var(--primary)]" : "border-[var(--border)]"
      }`}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-[var(--surface-elevated)]">
        <AssetThumbnail asset={asset} />
        {tab === "active" ? (
          <label
            className="absolute left-2 top-2 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-white/30 bg-black/55 backdrop-blur-sm transition hover:border-[var(--primary)]"
            aria-label={`Pilih ${displayAssetTitle(asset)}`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={onToggleSelect}
              className="h-3.5 w-3.5 cursor-pointer accent-[var(--primary)]"
            />
          </label>
        ) : null}
        <span className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
          {PUBLIC_MEDIA_KIND_LABELS[asset.media_kind]}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="min-w-0 flex-1">
          <p
            title={asset.title || asset.public_url.split("/").pop() || undefined}
            className="truncate text-xs font-bold text-[var(--text)]"
          >
            {displayAssetTitle(asset)}
          </p>
          <p className="truncate text-[11px] text-[var(--text-muted)]">
            {asset.category || "Tanpa kategori"} ·{" "}
            {asset.size_bytes ? formatBytes(asset.size_bytes) : (asset.mime_type?.split("/").pop()?.toUpperCase() ?? "—")}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--border)]/60 pt-2">
          <button
            type="button"
            onClick={onOpenUsage}
            className="cursor-pointer rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"
          >
            {asset.usage_count > 0 ? `Dipakai ${asset.usage_count}×` : "Belum dipakai"}
          </button>
          <div className="flex items-center gap-1">
            {tab === "active" ? (
              <>
                {!isRasterMediaKind(asset.media_kind) ? (
                  <button
                    type="button"
                    aria-label="Pratinjau media"
                    onClick={onOpenPreview}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--primary)] hover:border-[var(--primary)]"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
                <MediaVersionButton auth={auth} asset={asset} onFeedback={onFeedback} />
                <button
                  type="button"
                  aria-label="Edit metadata"
                  onClick={onOpenEdit}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Hapus aset"
                  onClick={onOpenDelete}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]/60"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={restoring}
                onClick={onRestore}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--surface-elevated)]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Pulihkan
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
