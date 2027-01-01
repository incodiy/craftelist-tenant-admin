"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import {
  AlertTriangle,
  CheckCircle2,
  CraftSelect,
  EmptyState,
  ErrorState,
  ExternalLink,
  FeedbackBanner,
  NoticeCallout,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { useCatalogPermissions } from "@/hooks/useCatalogPermissions";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import type { InventoryItemDto, MasterRefItem } from "@/lib/inventory-items-api";
import { ALLOWED_PUBLIC_IMAGE_MIMES, uploadPublicImage } from "@/lib/media-api";
import { listModifierGroups } from "@/lib/modifiers-api";
import {
  checkProductSlug,
  createProductWithRecipe,
  getProduct,
  getProductModifierGroups,
  type FulfillmentMode,
} from "@/lib/products-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  FULFILLMENT_MODE_LABELS,
  isValidProductSlug,
  SELECTION_MODE_LABELS,
  slugifyProductName,
} from "./catalog-utils";
import {
  makeCreateIngredientRow,
  ProductCreateRecipeSection,
  type ProductCreateIngredientRow,
} from "./ProductCreateRecipeSection";
import { ProductCreateSidebar } from "./ProductCreateSidebar";

const CraftEditor = dynamic(
  () => import("@craftelist/ui").then((m) => m.CraftEditor),
  { ssr: false, loading: () => <SkeletonBlock className="h-44 w-full" /> },
);

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums";

export function ProductCreatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const duplicateId = searchParams.get("duplicate");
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
  const [slugTouched, setSlugTouched] = useState(false);
  const [sku, setSku] = useState("");
  const [variantName, setVariantName] = useState("Reguler");
  const [barcode, setBarcode] = useState("");
  const [weightGram, setWeightGram] = useState("");
  const [prepMinutes, setPrepMinutes] = useState("0");
  const [poLeadHours, setPoLeadHours] = useState("0");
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
  const [modifierGroupIds, setModifierGroupIds] = useState<string[]>([]);
  const [recName, setRecName] = useState("");
  const [yieldQty, setYieldQty] = useState("1");
  const [multiplier, setMultiplier] = useState("1");
  const [bakeLossPct, setBakeLossPct] = useState("0");
  const [itemMap, setItemMap] = useState<Map<string, InventoryItemDto>>(new Map());
  const [lines, setLines] = useState<ProductCreateIngredientRow[]>([makeCreateIngredientRow()]);
  const [hydratedDupId, setHydratedDupId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [slugStatus, setSlugStatus] = useState<{ state: "idle" | "checking" | "ok" | "invalid" | "taken"; text?: string }>({ state: "idle" });
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useUnsavedChangesGuard(isDirty);
  const sidebarSync = useSyncedSidebarHeight(`${lines.length}-${modifierGroupIds.length}-${isFullscreen}`);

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
  const modGroupsQuery = useQuery({
    queryKey: ["tenant", "modifier-groups", activeTenantId],
    queryFn: () => listModifierGroups(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const dupQuery = useQuery({
    queryKey: ["tenant", "product-detail", activeTenantId, duplicateId],
    queryFn: () => getProduct(auth, duplicateId!),
    enabled: Boolean(duplicateId && accessToken && activeTenantId),
  });
  const dupModQuery = useQuery({
    queryKey: ["tenant", "product-modifier-links", activeTenantId, duplicateId],
    queryFn: () => getProductModifierGroups(auth, duplicateId!),
    enabled: Boolean(duplicateId && accessToken && activeTenantId),
  });

  useEffect(() => {
    const src = dupQuery.data?.data;
    if (!src || hydratedDupId === src.id) return;
    setName(`${src.name} (Salinan)`);
    setSlug(slugifyProductName(`${src.name}-salinan`));
    setSlugTouched(false);
    setCatId(src.category_id);
    setDescHtml(src.description ?? "");
    setIsPreorder(src.is_preorder_enabled);
    setIsReadyStock(src.is_ready_stock_enabled);
    setIsPublished(false);
    setImageAssetId(src.image_asset_id ?? null);
    setImageUrl(src.image_public_url ?? null);
    const v0 = src.variants[0];
    if (v0) {
      setPrice(v0.selling_price);
      setMode(v0.product_fulfillment_mode);
      setPoWeight(String(v0.po_quota_weight ?? 1));
      setPrepMinutes(String(v0.prep_time_minutes ?? 0));
      setPoLeadHours(String(v0.po_lead_time_hours ?? 0));
      setWeightGram(v0.weight_gram ?? "");
    }
    if (dupModQuery.data?.data) setModifierGroupIds(dupModQuery.data.data.modifier_group_ids);
    setIsDirty(true);
    setHydratedDupId(src.id);
  }, [dupQuery.data, dupModQuery.data, hydratedDupId]);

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
        const res = await checkProductSlug(auth, trimmed);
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
  }, [slug, auth, accessToken, activeTenantId]);

  const handleUploadPhoto = useCallback(
    (file: File, onProgress?: (percent: number) => void) =>
      uploadPublicImage(auth, file, "PRODUCT_IMAGE", onProgress),
    [auth],
  );
  const registerItem = useCallback((it: InventoryItemDto) => {
    setItemMap((prev) => new Map(prev).set(it.id, it));
  }, []);
  const markDirty = () => setIsDirty(true);

  const createMut = useMutation({
    mutationFn: () => {
      if (!catId || !unitId) throw new Error("Kategori produk dan Satuan Dasar wajib dipilih.");
      if (!isValidProductSlug(slug)) throw new Error("Format slug URL tidak valid.");
      if (slugStatus.state === "taken") throw new Error("Slug URL sudah dipakai produk lain.");
      const loss = Number(bakeLossPct || "0");
      if (loss < 0 || loss >= 100) throw new Error("Susut panggang harus 0 hingga kurang dari 100%.");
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
        barcode: barcode.trim() || null,
        weight_gram: weightGram.trim() || null,
        prep_time_minutes: Math.max(0, Number(prepMinutes) || 0),
        po_lead_time_hours: Math.max(0, Number(poLeadHours) || 0),
        modifier_group_ids: modifierGroupIds,
        product_fulfillment_mode: mode,
        po_quota_weight: Math.max(1, Number(poWeight) || 1),
        recipe: {
          name: recName.trim() || `Resep ${name.trim()}`,
          base_recipe_multiplier: multiplier.trim() || "1",
          expected_yield_qty: yieldQty.trim() || "1",
          bake_loss_pct: bakeLossPct.trim() || "0",
          ingredients: lines
            .filter((i) => i.inventory_item_id)
            .map(({ clientKey: _ck, ...rest }) => rest),
        },
      });
    },
    onSuccess: (res) => {
      setIsDirty(false);
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products-summary"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
      router.push(res?.data?.id ? `/catalog/products/${res.data.id}/edit` : "/catalog?tab=products");
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan produk." }),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk menambahkan produk." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">Masuk ke Craftelist →</Link>
      </SurfaceCard>
    );
  }

  const filledLines = lines.filter((i) => i.inventory_item_id);
  const estBatchCost = filledLines.reduce((acc, row) => {
    const it = itemMap.get(row.inventory_item_id);
    if (!it?.cost_visible || it.reference_unit_cost === null) return acc;
    const scale = row.scales_with_yield ? Number(multiplier || "1") : 1;
    return acc + Number(it.reference_unit_cost) * Number(row.qty_per_base_recipe || "0") * scale;
  }, 0);
  const estHppPerUnit = Number(yieldQty) > 0 ? estBatchCost / Number(yieldQty) : 0;
  const sellNum = Number(price || "0");
  const estMargin = sellNum > 0 && estHppPerUnit > 0 ? sellNum - estHppPerUnit : null;
  const canSubmit = Boolean(catId && unitId) && slugStatus.state !== "invalid" && slugStatus.state !== "taken";

  return (
    <div ref={scrollRef} className={isFullscreen ? "fixed inset-0 z-50 space-y-4 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "space-y-4"}>
      <CatalogStickyBar
        backHref="/catalog?tab=products"
        backLabel="Kembali ke Produk & Varian"
        title="Tambah Produk + Resep Atomik"
        badgeLabel={isPublished ? "Akan Tayang" : "Draf"}
        badgeTone={isPublished ? "success" : "neutral"}
        isDirty={isDirty}
        isSaving={createMut.isPending}
        canSave={perms.canManageCatalog && canSubmit}
        saveLabel="Simpan Produk + Resep"
        formId="product-create-form"
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        scrollContainerRef={scrollRef}
        extraActions={
          <Link href="/catalog/plans/create" className="hidden min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold hover:border-[var(--primary)] sm:inline-flex">
            R&amp;D Studio <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      {!perms.isLoading && !perms.canManageCatalog ? (
        <NoticeCallout tone="warning" title="Mode Hanya Baca (RBAC)">
          Peran Anda tidak memiliki izin menambah produk katalog.
        </NoticeCallout>
      ) : null}
      {catsQuery.isError ? <ErrorState message={catsQuery.error.message} onRetry={() => void catsQuery.refetch()} /> : null}
      {unitsQuery.isError ? <ErrorState message={unitsQuery.error.message} onRetry={() => void unitsQuery.refetch()} /> : null}
      {modGroupsQuery.isError ? <ErrorState message={modGroupsQuery.error.message} onRetry={() => void modGroupsQuery.refetch()} /> : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <form
        id="product-create-form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setFeedback(null);
          createMut.mutate();
        }}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
      >
        <div ref={sidebarSync.leftRef} className="min-w-0">
          <fieldset disabled={!perms.canManageCatalog} className="min-w-0 space-y-4">
            <SurfaceCard className="space-y-4">
              <h2 className="text-sm font-bold text-[var(--text)]">1. Informasi Produk &amp; Varian Utama</h2>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text)]">Nama Produk *</label>
                  <input value={name} onChange={(e) => { const next = e.target.value; setName(next); if (!slugTouched) setSlug(slugifyProductName(next)); markDirty(); }} placeholder="Contoh: Brownies Panggang" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text)]">Slug URL Storefront *</label>
                  <input value={slug} onChange={(e) => { setSlugTouched(true); setSlug(e.target.value); markDirty(); }} placeholder="brownies-panggang" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm" />
                  {slugStatus.state === "ok" ? (
                    <p className="inline-flex items-center gap-1 text-[11px] text-[var(--success-fg)]"><CheckCircle2 className="h-3 w-3" aria-hidden="true" />{slugStatus.text}</p>
                  ) : slugStatus.state === "taken" || slugStatus.state === "invalid" ? (
                    <p className="inline-flex items-center gap-1 text-[11px] text-[var(--danger-fg)]"><AlertTriangle className="h-3 w-3" aria-hidden="true" />{slugStatus.text}</p>
                  ) : null}
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text)]">Kode SKU Varian *</label>
                  <input value={sku} onChange={(e) => { setSku(e.target.value); markDirty(); }} placeholder="Contoh: BCG-REG" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text)]">Nama Varian *</label>
                  <input value={variantName} onChange={(e) => { setVariantName(e.target.value); markDirty(); }} placeholder="Reguler" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
                </div>
                <div className="space-y-1"><label className="text-xs font-semibold text-[var(--text)]">Harga Jual (Rp) *</label><FormattedNumberInput value={price} onValueChange={(v) => { setPrice(v); markDirty(); }} placeholder="55000" required className={NUM_INPUT} /></div>
                <div className="space-y-1"><label className="text-xs font-semibold text-[var(--text)]">Bobot Kuota PO</label><FormattedNumberInput value={poWeight} allowDecimal={false} onValueChange={(v) => { setPoWeight(v); markDirty(); }} className={NUM_INPUT} /></div>
                <div className="space-y-1"><label className="text-xs font-semibold text-[var(--text)]">Barcode (opsional)</label><input value={barcode} onChange={(e) => { setBarcode(e.target.value); markDirty(); }} placeholder="EAN-13 / kode scan" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm" /></div>
                <div className="space-y-1"><label className="text-xs font-semibold text-[var(--text)]">Berat Bersih (gr)</label><FormattedNumberInput value={weightGram} onValueChange={(v) => { setWeightGram(v); markDirty(); }} placeholder="Opsional" className={NUM_INPUT} /></div>
                <div className="space-y-1"><label className="text-xs font-semibold text-[var(--text)]">Waktu Siap / Prep (menit)</label><FormattedNumberInput value={prepMinutes} allowDecimal={false} onValueChange={(v) => { setPrepMinutes(v); markDirty(); }} className={NUM_INPUT} /></div>
                <div className="space-y-1"><label className="text-xs font-semibold text-[var(--text)]">Lead Time PO (jam)</label><FormattedNumberInput value={poLeadHours} allowDecimal={false} onValueChange={(v) => { setPoLeadHours(v); markDirty(); }} className={NUM_INPUT} /></div>
                <CraftSelect id="prod-mode" label="Mode Pemenuhan" value={mode} onChange={(v) => { setMode(v as FulfillmentMode); markDirty(); }} options={(Object.keys(FULFILLMENT_MODE_LABELS) as FulfillmentMode[]).map((k) => ({ value: k, label: FULFILLMENT_MODE_LABELS[k] }))} />
                <CraftSelect id="prod-cat" label="Kategori Produk" value={catId} onChange={(v) => { setCatId(v); markDirty(); }} placeholder="Pilih kategori..." options={(catsQuery.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
                <div className="sm:col-span-2"><CraftSelect id="prod-unit" label="Satuan Dasar" value={unitId} onChange={(v) => { setUnitId(v); markDirty(); }} placeholder="Pilih satuan dasar..." options={(unitsQuery.data?.data ?? []).map((u) => ({ value: u.id, label: u.code ? `${u.code} — ${u.name}` : u.name }))} /></div>
              </div>

              <div className="flex flex-wrap gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
                <label className="flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" checked={isReadyStock} onChange={(e) => { setIsReadyStock(e.target.checked); markDirty(); }} className="accent-[var(--primary)]" />Ready Stock</label>
                <label className="flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" checked={isPreorder} onChange={(e) => { setIsPreorder(e.target.checked); markDirty(); }} className="accent-[var(--primary)]" />Pre-Order (PO)</label>
                <label className="flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" checked={isPublished} onChange={(e) => { setIsPublished(e.target.checked); markDirty(); }} className="accent-[var(--primary)]" />Tayangkan di Storefront Publik</label>
              </div>

              {(modGroupsQuery.data?.data.length ?? 0) > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--text)]">Tautan Grup Modifier Storefront (opsional)</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(modGroupsQuery.data?.data ?? []).map((g) => {
                      const checked = modifierGroupIds.includes(g.id);
                      return (
                        <label key={g.id} className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${checked ? "border-[var(--primary)] bg-[var(--primary)]/10" : "border-[var(--border)] bg-[var(--surface-elevated)]/30"}`}>
                          <span className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={checked} onChange={() => { setModifierGroupIds((p) => (p.includes(g.id) ? p.filter((x) => x !== g.id) : [...p, g.id])); markDirty(); }} className="accent-[var(--primary)]" />{g.name}</span>
                          <StatusBadge label={SELECTION_MODE_LABELS[g.selection_mode] ?? g.selection_mode} tone="info" />
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text)]">Deskripsi Produk (disanitasi ganda ammonia + DOMPurify)</p>
                <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]"><CraftEditor key={hydratedDupId ?? "new"} height={180} initialContent={descHtml} onChange={({ html }) => { setDescHtml(html); markDirty(); }} /></div>
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--text)]">2. Foto Utama Produk (Opsional)</h2>
              <TenantImageUploadField auth={auth} mediaKind="PRODUCT_IMAGE" selectedAssetId={imageAssetId} visibility="public_media_assets" valueUrl={imageUrl} valueLabel={name || "Foto produk"} helperText="Format JPEG, PNG, atau WebP. Ditampilkan di katalog dan storefront." maxFileSizeMB={5} allowedMimeTypes={[...ALLOWED_PUBLIC_IMAGE_MIMES]} disabled={createMut.isPending || !perms.canManageCatalog} onUpload={handleUploadPhoto} onUploaded={(res) => { setImageAssetId(res.id); setImageUrl(res.url); markDirty(); setFeedback({ kind: "success", text: "Foto produk siap disimpan." }); }} onRemove={imageAssetId ? () => { setImageAssetId(null); setImageUrl(null); markDirty(); } : undefined} />
            </SurfaceCard>

            <ProductCreateRecipeSection auth={auth} categories={catsQuery.data?.data ?? []} itemMap={itemMap} recName={recName} multiplier={multiplier} yieldQty={yieldQty} bakeLossPct={bakeLossPct} lines={lines} canViewCosts={perms.canViewCosts} disabled={!perms.canManageCatalog} onChangeRecName={(v) => { setRecName(v); markDirty(); }} onChangeMultiplier={(v) => { setMultiplier(v); markDirty(); }} onChangeYieldQty={(v) => { setYieldQty(v); markDirty(); }} onChangeBakeLossPct={(v) => { setBakeLossPct(v); markDirty(); }} onRegisterItem={registerItem} onChangeLines={(next) => { setLines(next); markDirty(); }} />
          </fieldset>
        </div>

        <ProductCreateSidebar
          name={name}
          sku={sku}
          price={price}
          imageUrl={imageUrl}
          isPublished={isPublished}
          filledLineCount={filledLines.length}
          estHppPerUnit={estHppPerUnit}
          estMargin={estMargin}
          canViewCosts={perms.canViewCosts}
          canManageCatalog={perms.canManageCatalog}
          isSaving={createMut.isPending}
          canSubmit={canSubmit}
          asideStyle={sidebarSync.asideStyle}
          asideScrollCls={sidebarSync.asideScrollCls}
          asideContentRef={sidebarSync.asideContentRef}
        />
      </form>
    </div>
  );
}
