"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  Trash2,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import {
  createProductWithRecipe,
  listInventoryItems,
  type FulfillmentMode,
  type MasterRefItem,
  type RecipeIngredientInput,
} from "@/lib/f3-api";
import { ALLOWED_PUBLIC_IMAGE_MIMES, uploadPublicImage } from "@/lib/media-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { FULFILLMENT_MODE_LABELS, slugifyProductName } from "./catalog-utils";

const CraftEditor = dynamic(
  () => import("@craftelist/ui").then((m) => m.CraftEditor),
  { ssr: false, loading: () => <SkeletonBlock className="h-44 w-full" /> },
);

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums";

export function ProductCreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [sku, setSku] = useState("");
  const [variantName, setVariantName] = useState("Reguler");
  const [price, setPrice] = useState("");
  const [mode, setMode] = useState<FulfillmentMode>("HYBRID");
  const [poWeight, setPoWeight] = useState("1");
  const [isPreorder, setIsPreorder] = useState(true);
  const [isReadyStock, setIsReadyStock] = useState(true);
  const [isPublished, setIsPublished] = useState(false);
  const [imageAssetId, setImageAssetId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [descHtml, setDescHtml] = useState("");
  const [catId, setCatId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [recName, setRecName] = useState("");
  const [yieldQty, setYieldQty] = useState("1");
  const [multiplier, setMultiplier] = useState("1");
  const [ings, setIngs] = useState<RecipeIngredientInput[]>([
    { inventory_item_id: "", qty_per_base_recipe: "100", scales_with_yield: true, is_packaging: false },
  ]);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", activeTenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const catsQuery = useQuery({
    queryKey: ["tenant", "masters", "categories", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const unitsQuery = useQuery({
    queryKey: ["tenant", "masters", "units", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/units?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const handleUploadPhoto = useCallback(
    (file: File, onProgress?: (percent: number) => void) =>
      uploadPublicImage(auth, file, "PRODUCT_IMAGE", onProgress),
    [auth.tenantId, auth.token],
  );

  const createMut = useMutation({
    mutationFn: () => {
      if (!catId || !unitId) {
        throw new Error("Kategori produk dan Satuan Dasar wajib dipilih.");
      }
      return createProductWithRecipe(auth, {
        product: {
          category_id: catId,
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          description: descHtml || null,
          is_preorder_enabled: isPreorder,
          is_ready_stock_enabled: isReadyStock,
          is_published_storefront: isPublished,
          image_asset_id: imageAssetId,
        },
        sku_code: sku.trim(),
        variant_name: variantName.trim() || "Reguler",
        base_unit_id: unitId,
        selling_price: price.trim(),
        product_fulfillment_mode: mode,
        po_quota_weight: Math.max(1, Number(poWeight) || 1),
        recipe: {
          name: recName.trim() || `Resep ${name.trim()}`,
          base_recipe_multiplier: multiplier.trim() || "1",
          expected_yield_qty: yieldQty.trim() || "1",
          ingredients: ings.filter((i) => i.inventory_item_id),
        },
      });
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
      router.push(res?.data?.id ? `/catalog/products/${res.data.id}/edit` : "/catalog?tab=products");
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan produk.",
      }),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk menambahkan produk." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  function updateIng(idx: number, patch: Partial<RecipeIngredientInput>) {
    setIngs((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  const allItems = itemsQuery.data?.data ?? [];
  const filledIngs = ings.filter((i) => i.inventory_item_id);

  return (
    <div className="space-y-4">
      <div>
        <Link href="/catalog?tab=products" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Produk &amp; Varian
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text)]">Tambah Produk + Resep Atomik</h1>
      </div>

      {catsQuery.isError ? <ErrorState message={catsQuery.error.message} onRetry={() => void catsQuery.refetch()} /> : null}
      {unitsQuery.isError ? <ErrorState message={unitsQuery.error.message} onRetry={() => void unitsQuery.refetch()} /> : null}
      {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setFeedback(null);
          createMut.mutate();
        }}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
      >
        <div className="space-y-4">
          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold text-[var(--text)]">1. Informasi Produk &amp; Varian Utama</h2>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text)]">Nama Produk</label>
                <input
                  value={name}
                  onChange={(e) => {
                    const next = e.target.value;
                    setName(next);
                    if (!slugTouched) setSlug(slugifyProductName(next));
                  }}
                  placeholder="Contoh: Brownies Panggang"
                  required
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text)]">Slug URL Storefront</label>
                <input
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="brownies-panggang"
                  required
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text)]">Kode SKU Varian</label>
                <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Contoh: BCG-REG" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text)]">Nama Varian</label>
                <input value={variantName} onChange={(e) => setVariantName(e.target.value)} placeholder="Reguler" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text)]">Harga Jual (Rp)</label>
                <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="55000" required className={NUM_INPUT} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text)]">Bobot Kuota PO</label>
                <input value={poWeight} onChange={(e) => setPoWeight(e.target.value)} type="number" min={1} className={NUM_INPUT} />
              </div>
              <CraftSelect id="prod-mode" label="Mode Pemenuhan" value={mode} onChange={(v) => setMode(v as FulfillmentMode)} options={(Object.keys(FULFILLMENT_MODE_LABELS) as FulfillmentMode[]).map((k) => ({ value: k, label: FULFILLMENT_MODE_LABELS[k] }))} />
              <CraftSelect id="prod-cat" label="Kategori Produk" value={catId} onChange={setCatId} placeholder="Pilih kategori..." options={(catsQuery.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
              <div className="sm:col-span-2">
                <CraftSelect id="prod-unit" label="Satuan Dasar" value={unitId} onChange={setUnitId} placeholder="Pilih satuan dasar..." options={(unitsQuery.data?.data ?? []).map((u) => ({ value: u.id, label: u.code ? `${u.code} — ${u.name}` : u.name }))} />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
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
              <p className="text-xs font-semibold text-[var(--text)]">Deskripsi Produk (disanitasi ganda ammonia + DOMPurify)</p>
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                <CraftEditor height={180} initialContent={descHtml} onChange={({ html }) => setDescHtml(html)} />
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)]">2. Foto Utama Produk (Opsional)</h2>
            <TenantImageUploadField
              auth={auth}
              mediaKind="PRODUCT_IMAGE"
              selectedAssetId={imageAssetId}
              visibility="public_media_assets"
              valueUrl={imageUrl}
              valueLabel={name || "Foto produk"}
              helperText="Format JPEG, PNG, atau WebP. Ditampilkan di katalog dan storefront."
              maxFileSizeMB={5}
              allowedMimeTypes={[...ALLOWED_PUBLIC_IMAGE_MIMES]}
              disabled={createMut.isPending}
              onUpload={handleUploadPhoto}
              onUploaded={(res) => {
                setImageAssetId(res.id);
                setImageUrl(res.url);
                setFeedback({ kind: "success", text: "Foto produk siap disimpan." });
              }}
              onRemove={imageAssetId ? () => { setImageAssetId(null); setImageUrl(null); } : undefined}
            />
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)]">3. Komponen Resep Awal</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input value={recName} onChange={(e) => setRecName(e.target.value)} placeholder="Nama resep" className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
              <input value={multiplier} onChange={(e) => setMultiplier(e.target.value)} placeholder="Skala (mis. 4)" className={NUM_INPUT} />
              <input value={yieldQty} onChange={(e) => setYieldQty(e.target.value)} placeholder="Yield (mis. 5)" className={NUM_INPUT} />
            </div>
            <div className="space-y-2">
              {ings.map((ing, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-2.5">
                  <CraftSelect value={ing.inventory_item_id} onChange={(v) => updateIng(idx, { inventory_item_id: v })} placeholder="Pilih bahan / sub-resep..." className="min-w-52 flex-1" options={allItems.map((it) => ({ value: it.id, label: `${it.sku_code} — ${it.name}` }))} />
                  <input value={ing.qty_per_base_recipe} onChange={(e) => updateIng(idx, { qty_per_base_recipe: e.target.value })} placeholder="Qty" required className="min-h-10 w-24 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums" />
                  <label className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs">
                    <input type="checkbox" checked={ing.is_packaging} onChange={(e) => updateIng(idx, { is_packaging: e.target.checked, scales_with_yield: !e.target.checked })} className="accent-[var(--primary)]" />
                    Kemasan
                  </label>
                  {ings.length > 1 ? (
                    <button type="button" onClick={() => setIngs((p) => p.filter((_, i) => i !== idx))} title="Hapus baris bahan" aria-label="Hapus baris bahan" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
            <ActionButton type="button" variant="secondary" onClick={() => setIngs((p) => [...p, { inventory_item_id: "", qty_per_base_recipe: "1", scales_with_yield: true, is_packaging: false }])}>
              + Tambah Baris Bahan
            </ActionButton>
          </SurfaceCard>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <SurfaceCard className="space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)]">Pratinjau Produk</h2>
            <div className="flex items-center gap-3">
              <ItemThumbnail src={imageUrl} alt={name || "Produk"} itemType="FINISHED_GOOD" size="lg" />
              <StatusBadge label={isPublished ? "Akan Tayang" : "Draf"} tone={isPublished ? "success" : "neutral"} dot />
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Nama</dt><dd className="text-right font-semibold">{name || "-"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">SKU</dt><dd className="font-mono font-semibold">{sku || "-"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Baris Bahan</dt><dd className="font-mono font-semibold tabular-nums">{filledIngs.length}</dd></div>
              <div className="flex justify-between gap-2 border-t border-[var(--border)] pt-2">
                <dt className="text-[var(--text-muted)]">Harga Jual</dt>
                <dd className="font-bold"><MoneyText value={price.trim() || "0"} /></dd>
              </div>
            </dl>
            {feedback ? (
              <div className={`rounded-xl border px-3 py-2 text-xs font-medium ${feedback.kind === "error" ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]" : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"}`}>
                {feedback.text}
              </div>
            ) : null}
            <div className="flex flex-col gap-2 pt-1">
              <ActionButton type="submit" disabled={createMut.isPending || !catId || !unitId} className="w-full justify-center">
                {createMut.isPending ? "Menyimpan..." : "Simpan Produk + Resep"}
              </ActionButton>
              <Link href="/catalog?tab=products" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                Batal
              </Link>
            </div>
          </SurfaceCard>
        </aside>
      </form>
    </div>
  );
}
