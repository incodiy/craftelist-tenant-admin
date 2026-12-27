"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import {
  ActionButton,
  ArrowLeft,
  CraftSelect,
  EmptyState,
  ErrorState,
  ItemThumbnail,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { getProduct, updateProduct } from "@/lib/catalog-api";
import { listInventoryItems, type MasterRefItem } from "@/lib/f3-api";
import { ALLOWED_PUBLIC_IMAGE_MIMES, uploadPublicImage } from "@/lib/media-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getMinVariantPrice } from "./catalog-utils";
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
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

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
  const itemsQ = useQuery({
    queryKey: ["tenant", "inventory-items", activeTenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const existing = productQ.data?.data;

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
    setHydratedId(existing.id);
  }, [existing, hydratedId]);

  const handleUploadPhoto = useCallback(
    (file: File, onProgress?: (percent: number) => void) =>
      uploadPublicImage(auth, file, "PRODUCT_IMAGE", onProgress),
    [auth],
  );

  const saveMut = useMutation({
    mutationFn: () =>
      updateProduct(auth, productId, {
        category_id: catId || undefined,
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        description: descHtml,
        is_preorder_enabled: isPreorder,
        is_ready_stock_enabled: isReadyStock,
        is_published_storefront: isPublished,
        image_asset_id: clearImage ? null : imageAssetId ?? undefined,
        clear_image: clearImage,
      }),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "product-detail", activeTenantId, productId] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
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

  return (
    <div className="space-y-4">
      <div>
        <Link href="/catalog?tab=products" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Produk &amp; Varian
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text)]">Edit Produk: {existing.name}</h1>
      </div>

      {catsQ.isError ? <ErrorState message={catsQ.error.message} onRetry={() => void catsQ.refetch()} /> : null}
      {itemsQ.isError ? <ErrorState message={itemsQ.error.message} onRetry={() => void itemsQ.refetch()} /> : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <form
            id="product-edit-form"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setFeedback(null);
              saveMut.mutate();
            }}
            className="space-y-4"
          >
            <SurfaceCard className="space-y-4">
              <h2 className="text-sm font-bold text-[var(--text)]">1. Identitas, Foto &amp; Publikasi Produk</h2>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text)]">Nama Produk</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text)]">Slug URL Storefront</label>
                  <input value={slug} onChange={(e) => setSlug(e.target.value)} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <CraftSelect id="edit-prod-cat" label="Kategori Produk" value={catId} onChange={setCatId} options={(catsQ.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
                <label className="flex cursor-pointer items-center gap-2 font-medium">
                  <input type="checkbox" checked={isReadyStock} onChange={(e) => setIsReadyStock(e.target.checked)} className="accent-[var(--primary)]" />
                  Ready Stock
                </label>
                <label className="flex cursor-pointer items-center gap-2 font-medium">
                  <input type="checkbox" checked={isPreorder} onChange={(e) => setIsPreorder(e.target.checked)} className="accent-[var(--primary)]" />
                  Pre-Order (PO)
                </label>
                <label className="flex cursor-pointer items-center gap-2 font-medium">
                  <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="accent-[var(--primary)]" />
                  Tayangkan di Storefront Publik
                </label>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text)]">Deskripsi Produk</p>
                <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                  <CraftEditor key={hydratedId ?? "loading"} height={180} initialContent={descHtml} onChange={({ html }) => setDescHtml(html)} />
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
                disabled={saveMut.isPending}
                onUpload={handleUploadPhoto}
                onUploaded={(res) => {
                  setImageAssetId(res.id);
                  setImageUrl(res.url);
                  setClearImage(false);
                  setFeedback({ kind: "success", text: "Foto terunggah. Klik Simpan Perubahan." });
                }}
                onRemove={imageAssetId || imageUrl ? () => { setImageAssetId(null); setImageUrl(null); setClearImage(true); } : undefined}
              />
            </SurfaceCard>
          </form>

          <ProductGalleryCard
            auth={auth}
            productId={productId}
            onFeedback={setFeedback}
          />

          <ProductVariantsCard
            auth={auth}
            productId={productId}
            variants={existing.variants}
            items={itemsQ.data?.data ?? []}
            onFeedback={setFeedback}
          />

          <ProductModifierLinksCard
            auth={auth}
            productId={productId}
            onFeedback={setFeedback}
          />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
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
            {feedback ? (
              <div className={`rounded-xl border px-3 py-2 text-xs font-medium ${feedback.kind === "error" ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]" : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"}`}>
                {feedback.text}
              </div>
            ) : null}
            <div className="flex flex-col gap-2 pt-1">
              <ActionButton type="submit" form="product-edit-form" disabled={saveMut.isPending} className="w-full justify-center">
                {saveMut.isPending ? "Menyimpan..." : "Simpan Perubahan"}
              </ActionButton>
              <Link href="/catalog?tab=products" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                Kembali ke Katalog
              </Link>
            </div>
          </SurfaceCard>
        </aside>
      </div>
    </div>
  );
}
