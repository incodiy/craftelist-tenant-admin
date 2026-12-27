"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  DetailDrawer,
  Download,
  EmptyState,
  ErrorState,
  ExternalLink,
  Search,
  SkeletonBlock,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import {
  PUBLIC_MEDIA_KIND_LABELS,
  deletePublicMedia,
  getPublicMediaUsage,
  listPublicMedia,
  restorePublicMedia,
  updatePublicMedia,
  uploadPublicMediaFile,
  type PublicMediaAssetDto,
  type PublicMediaKind,
} from "@/lib/media-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { MediaAssetCard } from "./MediaAssetCard";
import { MediaExtraPreviewModal } from "./MediaExtraPreviewModal";
import { MediaUploadModal } from "./MediaUploadModal";

type FeedbackState = { kind: "success" | "error"; text: string } | null;

const KIND_FILTERS: Array<PublicMediaKind | ""> = [
  "",
  "PRODUCT_IMAGE",
  "TENANT_LOGO",
  "STATIC_QRIS",
  "VECTOR_SVG",
  "BRAND_VIDEO",
  "BRAND_AUDIO",
  "BRAND_DOCUMENT",
];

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
  const [previewTarget, setPreviewTarget] = useState<PublicMediaAssetDto | null>(null);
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

  const invalidateAll = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["tenant", "media-library"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "media-picker"] });
  }, [qc]);

  // Global clipboard paste upload (Ctrl+V) for quick image/SVG/media ingestion on /media.
  useEffect(() => {
    if (!enabled) return;
    const onPaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length === 0) return;
      e.preventDefault();
      try {
        await uploadPublicMediaFile(auth, files[0], undefined, undefined, {
          title: files[0].name || `Tempelan-${new Date().toISOString().slice(0, 19)}`,
        });
        setFeedback({
          kind: "success",
          text: `File "${files[0].name || "clipboard"}" berhasil ditempel & diunggah.`,
        });
        invalidateAll();
      } catch (err) {
        setFeedback({
          kind: "error",
          text: err instanceof Error ? err.message : "Gagal mengunggah file clipboard.",
        });
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [auth, enabled, invalidateAll]);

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
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal memperbarui media.",
      }),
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
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal menghapus aset media.",
      });
    },
  });

  const restoreMut = useMutation({
    mutationFn: (id: string) => restorePublicMedia(auth, id),
    onSuccess: () => {
      setFeedback({ kind: "success", text: "Aset media berhasil dipulihkan dari Kotak Sampah." });
      invalidateAll();
    },
    onError: (e) =>
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal memulihkan aset media.",
      }),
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
            Kelola foto publik, SVG vektor, video, audio, &amp; dokumen brand. Tekan Ctrl+V untuk tempel file cepat.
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
              summary="Hanya aset publik yang tampil di sini. Bukti bayar & ekspor privat tetap terisolasi."
              items={[
                { term: "Paste & Folder Drop", description: "Tekan Ctrl+V di halaman ini atau seret folder ke modal unggah." },
                { term: "Impor URL Aman", description: "Server memvalidasi DNS publik (SSRF Guard), magic bytes, & sanitasi SVG anti-XSS." },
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
          <div className="space-y-2.5">
            <div className="relative flex w-full items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, alt text, atau kategori..."
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {KIND_FILTERS.map((k) => (
                <button
                  key={k || "ALL"}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`min-h-8 shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition ${
                    kindFilter === k
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)]"
                  }`}
                >
                  {k ? PUBLIC_MEDIA_KIND_LABELS[k] : "Semua"}
                </button>
              ))}
            </div>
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
                ? "Klik + Unggah Media, tekan Ctrl+V, atau unggah foto dari halaman Produk/Bahan/Profil."
                : "Aset media yang dihapus sementara akan muncul di sini."
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {visibleItems.map((asset) => (
              <MediaAssetCard
                key={asset.id}
                asset={asset}
                auth={auth}
                tab={tab}
                checked={selectedIds.has(asset.id)}
                restoring={restoreMut.isPending}
                onToggleSelect={() => toggleSelect(asset.id)}
                onOpenUsage={() => setUsageTarget(asset)}
                onOpenPreview={() => setPreviewTarget(asset)}
                onOpenEdit={() => {
                  setEditTarget(asset);
                  setEditTitle(asset.title ?? "");
                  setEditAlt(asset.alt_text ?? "");
                  setEditCategory(asset.category ?? "");
                }}
                onOpenDelete={() => setDeleteTarget(asset)}
                onRestore={() => restoreMut.mutate(asset.id)}
                onFeedback={setFeedback}
              />
            ))}
          </div>
        )}
      </SplitSidebarLayout>

      <MediaUploadModal
        open={uploadOpen}
        auth={auth}
        onClose={() => setUploadOpen(false)}
        onUploaded={(text, kind = "success") => {
          setFeedback({ kind, text });
          invalidateAll();
        }}
      />

      <MediaExtraPreviewModal
        asset={previewTarget}
        auth={auth}
        onClose={() => setPreviewTarget(null)}
        onFeedback={setFeedback}
        onPosterCreated={invalidateAll}
      />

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
