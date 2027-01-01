"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import {
  ActionButton,
  AlertTriangle,
  CheckCircle2,
  CraftSelect,
  EmptyState,
  ErrorState,
  ExternalLink,
  FeedbackBanner,
  ItemThumbnail,
  MoneyText,
  NoticeCallout,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { useCatalogPermissions } from "@/hooks/useCatalogPermissions";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import type { MasterRefItem } from "@/lib/inventory-items-api";
import { ALLOWED_PUBLIC_IMAGE_MIMES, uploadPublicImage } from "@/lib/media-api";
import { checkProductSlug, getProduct, updateProduct } from "@/lib/products-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getMinVariantPrice, isValidProductSlug } from "./catalog-utils";
import { ProductGalleryCard } from "./ProductGalleryCard";
import { ProductModifierLinksCard } from "./ProductModifierLinksCard";
import { ProductVariantsCard } from "./ProductVariantsCard";

const CraftEditor = dynamic(
  () => import("@craftelist/ui").then((m) => m.CraftEditor),
  { ssr: false, loading: () => <SkeletonBlock className="h-44 w-full" /> },
);

export function ProductEditPage({ productId }: { productId: string }) {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = useMemo(
    () => ({ token: accessToken, tenantId: activeTenantId }),
    [accessToken, activeTenantId],
  );
  const perms = useCatalogPermissions(auth);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [catId, setCatId] = useState("");
  const [descHtml, setDescHtml] = useState("");
  const [isPreorder, setIsPreorder] = useState(true);
  const [isReadyStock, setIsReadyStock] = useState(true);
  const [isPublished, setIsPublished] = useState(false);
  const [imageAssetId, setImageAssetId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [clearImage, setClearImage] = useState(false);
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [slugStatus, setSlugStatus] = useState<{ state: "idle" | "checking" | "ok" | "invalid" | "taken"; text?: string }>({ state: "idle" });
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useUnsavedChangesGuard(isDirty);

  const productQ = useQuery({
    queryKey: ["tenant", "product-detail", activeTenantId, productId],
    queryFn: () => getProduct(auth, productId),
    enabled: Boolean(accessToken && activeTenantId && productId),
  });
  const catsQ = useQuery({
    queryKey: ["tenant", "masters", "categories", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const existing = productQ.data?.data;
  const sidebarSync = useSyncedSidebarHeight(`${existing?.variants.length ?? 0}-${isFullscreen}`);
  const markDirty = () => setIsDirty(true);

  useEffect(() => {
    if (!existing || hydratedId === existing.id) return;
    setName(existing.name);
    setSlug(existing.slug);
    setCatId(existing.category_id);
    setDescHtml(existing.description ?? "");
    setIsPreorder(existing.is_preorder_enabled);
    setIsReadyStock(existing.is_ready_stock_enabled);
    setIsPublished(existing.is_published_storefront);
    setImageAssetId(existing.image_asset_id ?? null);
    setImageUrl(existing.image_public_url ?? null);
    setClearImage(false);
    setIsDirty(false);
    setHydratedId(existing.id);
  }, [existing, hydratedId]);

  useEffect(() => {
    const trimmed = slug.trim().toLowerCase();
    if (!trimmed) { setSlugStatus({ state: "idle" }); return; }
    if (!isValidProductSlug(trimmed)) {
      setSlugStatus({ state: "invalid", text: "Gunakan huruf kecil, angka, dan tanda hubung (-)" });
      return;
    }
    if (!accessToken || !activeTenantId) return;
    let cancelled = false;
    setSlugStatus({ state: "checking" });
    const t = window.setTimeout(async () => {
      try {
        const res = await checkProductSlug(auth, trimmed, productId);
        if (cancelled) return;
        setSlugStatus(
          res.data.is_available
            ? { state: "ok", text: "Slug URL tersedia" }
            : { state: "taken", text: `Sudah dipakai "${res.data.conflict_label ?? trimmed}"` },
        );
      } catch {
        if (!cancelled) setSlugStatus({ state: "idle" });
      }
    }, 350);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [slug, auth, accessToken, activeTenantId, productId]);

  const handleUploadPhoto = useCallback(
    (file: File, onProgress?: (percent: number) => void) =>
      uploadPublicImage(auth, file, "PRODUCT_IMAGE", onProgress),
    [auth],
  );

  const saveMut = useMutation({
    mutationFn: () => {
      if (!isValidProductSlug(slug)) throw new Error("Format slug URL tidak valid.");
      if (slugStatus.state === "taken") throw new Error("Slug URL sudah dipakai produk lain.");
      return updateProduct(auth, productId, {
        category_id: catId || undefined,
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        description: descHtml,
        is_preorder_enabled: isPreorder,
        is_ready_stock_enabled: isReadyStock,
        is_published_storefront: isPublished,
        image_asset_id: clearImage ? null : imageAssetId ?? undefined,
        clear_image: clearImage,
      });
    },
    onSuccess: (res) => {
      setIsDirty(false);
      void qc.invalidateQueries({ queryKey: ["tenant", "product-detail", activeTenantId, productId] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products-summary"] });
      if (res?.data) {
        setImageAssetId(res.data.image_asset_id ?? null);
        setImageUrl(res.data.image_public_url ?? null);
        setClearImage(false);
      }
      setFeedback({ kind: "success", text: "Perubahan produk berhasil disimpan." });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memperbarui produk." }),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengedit produk." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">Masuk ke Craftelist →</Link>
      </SurfaceCard>
    );
  }
  if (productQ.isLoading) return <SkeletonBlock className="h-96 w-full" />;
  if (productQ.isError) return <ErrorState message={productQ.error.message} onRetry={() => void productQ.refetch()} />;
  if (!existing) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Produk tidak ditemukan" description="Produk mungkin telah dihapus." />
        <Link href="/catalog?tab=products" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold">← Kembali ke Produk</Link>
      </SurfaceCard>
    );
  }

  const canSubmit = slugStatus.state !== "invalid" && slugStatus.state !== "taken";

  return (
    <div
      ref={scrollRef}
      className={isFullscreen ? "fixed inset-0 z-50 space-y-4 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "space-y-4"}
    >
      <CatalogStickyBar
        backHref="/catalog?tab=products"
        backLabel="Kembali ke Produk & Varian"
        title={`Edit Produk: ${existing.name}`}
        badgeLabel={isPublished ? "Tayang" : "Draf"}
        badgeTone={isPublished ? "success" : "neutral"}
        isDirty={isDirty}
        isSaving={saveMut.isPending}
        canSave={perms.canManageCatalog && canSubmit}
        saveLabel="Simpan Perubahan"
        formId="product-edit-form"
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        scrollContainerRef={scrollRef}
      />

      {!perms.isLoading && !perms.canManageCatalog ? (
        <NoticeCallout tone="warning" title="Mode Hanya Baca (RBAC)">
          Peran Anda tidak memiliki izin mengubah produk katalog.
        </NoticeCallout>
      ) : null}
      {catsQ.isError ? <ErrorState message={catsQ.error.message} onRetry={() => void catsQ.refetch()} /> : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div ref={sidebarSync.leftRef} className="min-w-0 space-y-4">
          <form
            id="product-edit-form"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setFeedback(null);
              saveMut.mutate();
            }}
            className="space-y-4"
          >
            <fieldset disabled={!perms.canManageCatalog} className="space-y-4">
              <SurfaceCard className="space-y-4">
                <h2 className="text-sm font-bold text-[var(--text)]">1. Identitas, Foto &amp; Publikasi Produk</h2>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--text)]">Nama Produk *</label>
                    <input value={name} onChange={(e) => { setName(e.target.value); markDirty(); }} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--text)]">Slug URL Storefront *</label>
                    <input value={slug} onChange={(e) => { setSlug(e.target.value); markDirty(); }} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm" />
                    {slugStatus.state === "ok" ? (
                      <p className="inline-flex items-center gap-1 text-[11px] text-[var(--success-fg)]"><CheckCircle2 className="h-3 w-3" aria-hidden="true" />{slugStatus.text}</p>
                    ) : slugStatus.state === "taken" || slugStatus.state === "invalid" ? (
                      <p className="inline-flex items-center gap-1 text-[11px] text-[var(--danger-fg)]"><AlertTriangle className="h-3 w-3" aria-hidden="true" />{slugStatus.text}</p>
                    ) : null}
                  </div>
                  <div className="sm:col-span-2">
                    <CraftSelect id="edit-prod-cat" label="Kategori Produk" value={catId} onChange={(v) => { setCatId(v); markDirty(); }} options={(catsQ.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
                  <label className="flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" checked={isReadyStock} onChange={(e) => { setIsReadyStock(e.target.checked); markDirty(); }} className="accent-[var(--primary)]" />Ready Stock</label>
                  <label className="flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" checked={isPreorder} onChange={(e) => { setIsPreorder(e.target.checked); markDirty(); }} className="accent-[var(--primary)]" />Pre-Order (PO)</label>
                  <label className="flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" checked={isPublished} onChange={(e) => { setIsPublished(e.target.checked); markDirty(); }} className="accent-[var(--primary)]" />Tayangkan di Storefront Publik</label>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--text)]">Deskripsi Produk</p>
                  <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                    <CraftEditor key={hydratedId ?? "loading"} height={180} initialContent={descHtml} onChange={({ html }) => { setDescHtml(html); markDirty(); }} />
                  </div>
                </div>
                <TenantImageUploadField
                  auth={auth}
                  mediaKind="PRODUCT_IMAGE"
                  selectedAssetId={imageAssetId}
                  visibility="public_media_assets"
                  valueUrl={imageUrl}
                  valueLabel={name || "Foto produk"}
                  helperText="Format JPEG, PNG, atau WebP."
                  maxFileSizeMB={5}
                  allowedMimeTypes={[...ALLOWED_PUBLIC_IMAGE_MIMES]}
                  disabled={saveMut.isPending || !perms.canManageCatalog}
                  onUpload={handleUploadPhoto}
                  onUploaded={(res) => {
                    setImageAssetId(res.id);
                    setImageUrl(res.url);
                    setClearImage(false);
                    markDirty();
                    setFeedback({ kind: "success", text: "Foto terunggah. Klik Simpan Perubahan." });
                  }}
                  onRemove={imageAssetId || imageUrl ? () => { setImageAssetId(null); setImageUrl(null); setClearImage(true); markDirty(); } : undefined}
                />
              </SurfaceCard>
            </fieldset>
          </form>

          <ProductGalleryCard
            auth={auth}
            productId={productId}
            disabled={!perms.canManageCatalog}
            onPrimaryImageChanged={(nextId, nextUrl) => {
              setImageAssetId(nextId);
              setImageUrl(nextUrl);
              setClearImage(false);
              void qc.invalidateQueries({ queryKey: ["tenant", "product-detail", activeTenantId, productId] });
            }}
            onFeedback={setFeedback}
          />

          <ProductVariantsCard
            auth={auth}
            productId={productId}
            variants={existing.variants}
            categories={catsQ.data?.data ?? []}
            canViewCosts={perms.canViewCosts}
            canManageCatalog={perms.canManageCatalog}
            onFeedback={setFeedback}
          />

          <ProductModifierLinksCard
            auth={auth}
            productId={productId}
            disabled={!perms.canManageCatalog}
            onFeedback={setFeedback}
          />
        </div>

        <aside style={sidebarSync.asideStyle} className={`space-y-4 lg:sticky lg:top-20 lg:self-start ${sidebarSync.asideScrollCls}`}>
          <div ref={sidebarSync.asideContentRef} className="space-y-4">
            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Produk</h2>
              <div className="flex items-center gap-3">
                <ItemThumbnail src={imageUrl} alt={name || "Produk"} itemType="FINISHED_GOOD" size="lg" />
                <div className="space-y-1">
                  <StatusBadge label={isPublished ? "Tayang" : "Draf"} tone={isPublished ? "success" : "neutral"} dot />
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">/{slug}</p>
                </div>
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Total Varian</dt><dd className="font-mono font-semibold tabular-nums">{existing.variants.length}</dd></div>
                <div className="flex justify-between border-t border-[var(--border)] pt-2"><dt className="text-[var(--text-muted)]">Mulai Dari</dt><dd className="font-bold"><MoneyText value={getMinVariantPrice(existing.variants)} /></dd></div>
              </dl>
              <div className="flex flex-col gap-2 pt-1">
                {perms.canManageCatalog ? (
                  <ActionButton type="submit" form="product-edit-form" disabled={saveMut.isPending || !canSubmit} className="w-full justify-center">
                    {saveMut.isPending ? "Menyimpan..." : "Simpan Perubahan"}
                  </ActionButton>
                ) : null}
                <Link
                  href={
                    existing.variants.find((v) => v.is_active)?.linked_inventory_item_id
                      ? `/hpp-simulator?outputItemId=${existing.variants.find((v) => v.is_active)!.linked_inventory_item_id}`
                      : "/hpp-simulator"
                  }
                  className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] text-xs font-semibold hover:border-[var(--primary)]"
                >
                  Kalkulator HPP <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                {existing.source_plan_id ? (
                  <Link href={`/catalog/plans/${existing.source_plan_id}`} className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/20">
                    Buka Rencana R&amp;D Asal <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
                <Link href="/catalog?tab=products" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                  Kembali ke Katalog
                </Link>
              </div>
            </SurfaceCard>
          </div>
        </aside>
      </div>
    </div>
  );
}
