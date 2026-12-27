"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CraftSingleImageUpload } from "@craftelist/ui/media";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSelect,
  DetailDrawer,
  Download,
  EmptyState,
  ErrorState,
  ExternalLink,
  Pencil,
  RotateCcw,
  Search,
  SkeletonBlock,
  StatCard,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import {
  deletePublicMedia,
  getPublicMediaUsage,
  listPublicMedia,
  restorePublicMedia,
  updatePublicMedia,
  uploadPublicImage,
  type PublicMediaAssetDto,
  type PublicMediaKind,
} from "@/lib/media-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { MediaVersionButton } from "./MediaVersionButton";

type FeedbackState = { kind: "success" | "error"; text: string } | null;

const KIND_LABELS: Record<PublicMediaKind, string> = {
  PRODUCT_IMAGE: "Produk & Bahan",
  TENANT_LOGO: "Logo Brand",
  STATIC_QRIS: "QRIS Statis",
};

function formatBytes(n?: number | null): string {
  if (!n || n <= 0) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaLibraryPage() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = useMemo(
    () => ({ token: accessToken, tenantId: activeTenantId }),
    [accessToken, activeTenantId],
  );

  const [tab, setTab] = useState<"active" | "trash">("active");
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<PublicMediaKind | "">("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadKind, setUploadKind] = useState<PublicMediaKind>("PRODUCT_IMAGE");
  const [uploadCategory, setUploadCategory] = useState("");
  const [editTarget, setEditTarget] = useState<PublicMediaAssetDto | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAlt, setEditAlt] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [usageTarget, setUsageTarget] = useState<PublicMediaAssetDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PublicMediaAssetDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const enabled = Boolean(accessToken && activeTenantId);

  const activeQ = useQuery({
    queryKey: ["tenant", "media-library", activeTenantId, "active", kindFilter, search],
    queryFn: () =>
      listPublicMedia(auth, {
        page: 1,
        perPage: 100,
        mediaKind: kindFilter || undefined,
        search: search.trim() || undefined,
        trashed: false,
      }),
    enabled,
  });

  const trashQ = useQuery({
    queryKey: ["tenant", "media-library", activeTenantId, "trash"],
    queryFn: () => listPublicMedia(auth, { page: 1, perPage: 100, trashed: true }),
    enabled,
  });

  const usageQ = useQuery({
    queryKey: ["tenant", "media-usage", activeTenantId, usageTarget?.id],
    queryFn: () => getPublicMediaUsage(auth, usageTarget!.id),
    enabled: Boolean(enabled && usageTarget),
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["tenant", "media-library"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "media-picker"] });
  };

  const updateMut = useMutation({
    mutationFn: () =>
      updatePublicMedia(auth, editTarget!.id, {
        title: editTitle.trim() || undefined,
        alt_text: editAlt.trim() || undefined,
        category: editCategory.trim() || undefined,
        clear_category: editCategory.trim() === "" && Boolean(editTarget?.category),
      }),
    onSuccess: () => {
      setEditTarget(null);
      setFeedback({ kind: "success", text: "Metadata media berhasil diperbarui." });
      invalidateAll();
    },
    onError: (e) =>
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memperbarui media." }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deletePublicMedia(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Aset media dipindahkan ke Kotak Sampah." });
      invalidateAll();
    },
    onError: (e) => {
      setDeleteTarget(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus aset media." });
    },
  });

  const restoreMut = useMutation({
    mutationFn: (id: string) => restorePublicMedia(auth, id),
    onSuccess: () => {
      setFeedback({ kind: "success", text: "Aset media berhasil dipulihkan dari Kotak Sampah." });
      invalidateAll();
    },
    onError: (e) =>
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memulihkan aset media." }),
  });

  if (!enabled) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk mengelola Galeri Media."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const activeItems = activeQ.data?.data ?? [];
  const trashItems = trashQ.data?.data ?? [];
  const visibleItems = tab === "active" ? activeItems : trashItems;
  const usedCount = activeItems.filter((a) => a.usage_count > 0).length;
  const currentQ = tab === "active" ? activeQ : trashQ;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkZip = async () => {
    const chosen = activeItems.filter((a) => selectedIds.has(a.id));
    if (chosen.length === 0) return;
    try {
      const { downloadBatchAsZip } = await import("@craftelist/ui/media");
      await downloadBatchAsZip(
        chosen.map((a) => ({
          id: a.id,
          url: a.public_url,
          title: a.title || a.id,
          mimeType: a.mime_type ?? undefined,
          sizeBytes: a.size_bytes ?? undefined,
        })),
        "craftelist-media-assets.zip",
      );
      setFeedback({ kind: "success", text: `${chosen.length} aset diunduh sebagai ZIP.` });
      setSelectedIds(new Set());
    } catch (e) {
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal membuat arsip ZIP.",
      });
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--text)]">Galeri Media</h1>
            <TenantScopeBadge />
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola foto publik produk, bahan, logo brand, &amp; QRIS statis dengan audit pemakaian dan Kotak Sampah aman.
          </p>
        </div>
        <ActionButton type="button" onClick={() => setUploadOpen(true)} className="min-h-10 shrink-0">
          + Unggah Media
        </ActionButton>
      </header>

      <SplitSidebarLayout
        sidebar={
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              <StatCard label="Aset Aktif" value={activeItems.length} tone="neutral" loading={activeQ.isLoading} />
              <StatCard label="Sedang Dipakai" value={usedCount} tone="success" loading={activeQ.isLoading} />
              <StatCard label="Kotak Sampah" value={trashItems.length} tone={trashItems.length > 0 ? "warning" : "neutral"} loading={trashQ.isLoading} />
            </div>
            <ContextualGuideBanner
              compact
              storageKey="media-library"
              defaultOpen
              title="Panduan Galeri Media"
              summary="Hanya aset publik (produk, bahan, logo, QRIS) yang tampil di sini. Bukti bayar & ekspor privat tetap terisolasi."
              items={[
                { term: "Proteksi Hapus (409)", description: "Aset yang masih dipakai produk, bahan, logo, atau QRIS tidak bisa dihapus sebelum dilepas." },
                { term: "Deduplikasi SHA-256", description: "Upload gambar identik otomatis terdeteksi agar bisa memakai ulang aset lama." },
              ]}
            />
          </>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
            {(["active", "trash"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setSelectedIds(new Set());
                }}
                className={`min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold transition ${
                  tab === t
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {t === "active" ? `Aset Aktif (${activeItems.length})` : `Kotak Sampah (${trashItems.length})`}
              </button>
            ))}
          </div>

          {tab === "active" && selectedIds.size > 0 ? (
            <ActionButton type="button" variant="secondary" onClick={() => void handleBulkZip()} className="min-h-9 gap-1.5 text-xs">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh ZIP ({selectedIds.size})
            </ActionButton>
          ) : null}
        </div>

        {tab === "active" ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex min-w-[220px] flex-1 items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, alt text, atau kategori..."
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>
            {(["", "PRODUCT_IMAGE", "TENANT_LOGO", "STATIC_QRIS"] as const).map((k) => (
              <button
                key={k || "ALL"}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`min-h-9 cursor-pointer rounded-full border px-3 text-xs font-semibold transition ${
                  kindFilter === k
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)]"
                }`}
              >
                {k ? KIND_LABELS[k] : "Semua"}
              </button>
            ))}
          </div>
        ) : null}

        {feedback ? (
          <div
            role={feedback.kind === "error" ? "alert" : "status"}
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              feedback.kind === "error"
                ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]"
                : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        {currentQ.isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-52 w-full rounded-2xl" />
            ))}
          </div>
        ) : currentQ.isError ? (
          <ErrorState message={currentQ.error.message} onRetry={() => void currentQ.refetch()} />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            title={tab === "active" ? "Belum ada media publik" : "Kotak Sampah kosong"}
            description={
              tab === "active"
                ? "Klik + Unggah Media atau unggah foto dari halaman Produk/Bahan/Profil."
                : "Aset media yang dihapus sementara akan muncul di sini."
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {visibleItems.map((asset) => {
              const checked = selectedIds.has(asset.id);
              return (
                <div
                  key={asset.id}
                  className={`flex flex-col overflow-hidden rounded-2xl border bg-[var(--surface)] transition ${
                    checked ? "border-[var(--primary)] ring-1 ring-[var(--primary)]" : "border-[var(--border)]"
                  }`}
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-[var(--surface-elevated)]">
                    <img src={asset.public_url} alt={asset.alt_text || asset.title || "Media"} className="h-full w-full object-cover" />
                    {tab === "active" ? (
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(asset.id)}
                        aria-label={`Pilih ${asset.title || asset.id}`}
                        className="absolute left-2 top-2 h-4 w-4 cursor-pointer accent-[var(--primary)]"
                      />
                    ) : null}
                    <span className="absolute right-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {KIND_LABELS[asset.media_kind]}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[var(--text)]">{asset.title || "Tanpa Judul"}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {asset.category || "Tanpa kategori"} · {formatBytes(asset.size_bytes)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--border)]/60 pt-2">
                      <button
                        type="button"
                        onClick={() => setUsageTarget(asset)}
                        className="cursor-pointer rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"
                      >
                        {asset.usage_count > 0 ? `Dipakai ${asset.usage_count}×` : "Belum dipakai"}
                      </button>
                      <div className="flex items-center gap-1">
                        {tab === "active" ? (
                          <>
                            <MediaVersionButton auth={auth} asset={asset} onFeedback={setFeedback} />
                            <button
                              type="button"
                              aria-label="Edit metadata"
                              onClick={() => {
                                setEditTarget(asset);
                                setEditTitle(asset.title ?? "");
                                setEditAlt(asset.alt_text ?? "");
                                setEditCategory(asset.category ?? "");
                              }}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label="Hapus aset"
                              onClick={() => setDeleteTarget(asset)}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]/60"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={restoreMut.isPending}
                            onClick={() => restoreMut.mutate(asset.id)}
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
            })}
          </div>
        )}
      </SplitSidebarLayout>

      <DetailDrawer open={uploadOpen} onClose={() => setUploadOpen(false)} variant="modal" maxWidthClass="max-w-lg" title="Unggah Media Publik Baru" subtitle="EXIF/GPS otomatis dibersihkan & WebP opsional aktif.">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <CraftSelect id="upload-media-kind" label="Jenis Media" value={uploadKind} onChange={(v) => setUploadKind(v as PublicMediaKind)} options={[{ value: "PRODUCT_IMAGE", label: "Produk & Bahan" }, { value: "TENANT_LOGO", label: "Logo Brand" }, { value: "STATIC_QRIS", label: "QRIS Statis" }]} />
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Kategori (opsional)</span>
              <input value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)} placeholder="mis. Roti, Cake, Promo" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </label>
          </div>
          <CraftSingleImageUpload
            visibility="public_media_assets"
            optimizeWebP={uploadKind !== "STATIC_QRIS"}
            onUpload={(file, onProgress) => uploadPublicImage(auth, file, uploadKind, onProgress, { category: uploadCategory.trim() || undefined })}
            onUploaded={() => {
              setUploadOpen(false);
              setUploadCategory("");
              setFeedback({ kind: "success", text: "Media berhasil diunggah ke Galeri." });
              invalidateAll();
            }}
          />
        </div>
      </DetailDrawer>

      <DetailDrawer open={Boolean(editTarget)} onClose={() => setEditTarget(null)} variant="modal" maxWidthClass="max-w-md" title="Edit Metadata Media">
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); updateMut.mutate(); }} className="space-y-3">
          <label className="block space-y-1.5 text-xs font-semibold"><span>Judul</span><input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" /></label>
          <label className="block space-y-1.5 text-xs font-semibold"><span>Kategori</span><input value={editCategory} onChange={(e) => setEditCategory(e.target.value)} placeholder="Kosongkan untuk menghapus kategori" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" /></label>
          <label className="block space-y-1.5 text-xs font-semibold"><span>Alt Text (Aksesibilitas &amp; SEO)</span><input value={editAlt} onChange={(e) => setEditAlt(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" /></label>
          <div className="flex justify-end gap-2 pt-2">
            <ActionButton type="button" variant="secondary" onClick={() => setEditTarget(null)}>Batal</ActionButton>
            <ActionButton type="submit" disabled={updateMut.isPending}>{updateMut.isPending ? "Menyimpan..." : "Simpan"}</ActionButton>
          </div>
        </form>
      </DetailDrawer>

      <DetailDrawer open={Boolean(usageTarget)} onClose={() => setUsageTarget(null)} variant="modal" maxWidthClass="max-w-md" title="Audit Pemakaian Aset" subtitle={usageTarget?.title || undefined}>
        {usageQ.isLoading ? (
          <SkeletonBlock className="h-24 w-full rounded-xl" />
        ) : usageQ.isError ? (
          <ErrorState message={usageQ.error.message} onRetry={() => void usageQ.refetch()} />
        ) : (usageQ.data?.data ?? []).length === 0 ? (
          <EmptyState title="Aset belum digunakan" description="Aman untuk dipindahkan ke Kotak Sampah bila tidak diperlukan." />
        ) : (
          <div className="space-y-2">
            {(usageQ.data?.data ?? []).map((u) => (
              <Link key={`${u.entity_type}-${u.entity_id}`} href={u.entity_url} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3 text-xs transition hover:border-[var(--primary)]">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--text)]">{u.entity_title}</p>
                  <StatusBadge label={u.entity_type} tone="info" />
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Pindahkan "${deleteTarget?.title || "Aset"}" ke Kotak Sampah?`}
        description="Aset masih dapat dipulihkan dari tab Kotak Sampah. Penghapusan ditolak (409) bila aset masih dipakai."
        confirmLabel="Pindahkan"
        danger
        loading={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
