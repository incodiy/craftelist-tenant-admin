"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import {
  EmptyState,
  ErrorState,
  FeedbackBanner,
  NoticeCallout,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { useCatalogPermissions } from "@/hooks/useCatalogPermissions";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import {
  checkInventoryItemSku,
  createInventoryItem,
  getInventoryItem,
  updateInventoryItem,
  type InventoryItemDto,
  type InventoryItemType,
  type MasterRefItem,
} from "@/lib/inventory-items-api";
import { listMasterRecords } from "@/lib/masters-api";
import { ALLOWED_PUBLIC_IMAGE_MIMES, uploadPublicImage } from "@/lib/media-api";
import {
  computePackUnitCostPreview,
  formatCleanDecimal,
  formatFriendlyUnitLabel,
} from "@/lib/number-format";
import { listSubstitutionGroups } from "@/lib/product-studio-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { multiplyDecimalExact, suggestInventorySku } from "./catalog-utils";
import { InventoryItemIdentityCard, type SkuAvailabilityState } from "./InventoryItemIdentityCard";
import { InventoryItemSidebar } from "./InventoryItemSidebar";
import { ItemPackPriceCalculator } from "./ItemPackPriceCalculator";
import type { ItemSubGroupMembershipRow } from "./ItemSubstitutionGroupsField";
import { ItemSupplierQuotesPanel } from "./ItemSupplierQuotesPanel";

function mapSubRows(existing: InventoryItemDto): ItemSubGroupMembershipRow[] {
  const ms = existing.substitution_groups ?? [];
  if (ms.length > 0) {
    return ms.map((m) => ({
      substitution_group_id: m.substitution_group_id,
      substitution_ratio: formatCleanDecimal(m.substitution_ratio, 2) || "1",
      quality_tier: m.quality_tier,
      is_default: m.is_default,
      compatibility_note: m.compatibility_note ?? "",
    }));
  }
  if (existing.substitution_group_id) {
    return [{ substitution_group_id: existing.substitution_group_id, substitution_ratio: "1", quality_tier: "STANDARD", is_default: true, compatibility_note: "" }];
  }
  return [];
}

export function InventoryItemFormPage({ mode, itemId }: { mode: "create" | "edit"; itemId?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const duplicateId = mode === "create" ? searchParams.get("duplicate") : null;
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = useMemo(() => ({ token: accessToken, tenantId: activeTenantId }), [accessToken, activeTenantId]);
  const perms = useCatalogPermissions(auth);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [itemType, setItemType] = useState<InventoryItemType>("RAW_MATERIAL");
  const [categoryId, setCategoryId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [priceInputMode, setPriceInputMode] = useState<"pack" | "unit">("pack");
  const [packPrice, setPackPrice] = useState("");
  const [packSize, setPackSize] = useState("1000");
  const [unitCost, setUnitCost] = useState("");
  const [syncSupplierQuote, setSyncSupplierQuote] = useState(true);
  const [minStock, setMinStock] = useState("0");
  const [shelfLife, setShelfLife] = useState("");
  const [gramsPerUnit, setGramsPerUnit] = useState("");
  const [prefSupplierId, setPrefSupplierId] = useState("");
  const [subRows, setSubRows] = useState<ItemSubGroupMembershipRow[]>([]);
  const [imageAssetId, setImageAssetId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageTitle, setImageTitle] = useState("");
  const [clearImage, setClearImage] = useState(false);
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [skuStatus, setSkuStatus] = useState<SkuAvailabilityState>({ state: "idle" });
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useUnsavedChangesGuard(isDirty);
  const sidebarSync = useSyncedSidebarHeight(`${itemType}-${subRows.length}-${isFullscreen}-${perms.canViewCosts}`);

  const sourceId = mode === "edit" ? itemId : duplicateId;
  const enabledAuth = Boolean(accessToken && activeTenantId);
  const itemQuery = useQuery({
    queryKey: ["tenant", "inventory-item-detail", activeTenantId, sourceId],
    queryFn: () => getInventoryItem(auth, sourceId!),
    enabled: Boolean(sourceId) && enabledAuth,
  });
  const catsQuery = useQuery({
    queryKey: ["tenant", "masters", "categories", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth),
    enabled: enabledAuth,
  });
  const unitsQuery = useQuery({
    queryKey: ["tenant", "masters", "units", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/units?page=1&per_page=100", { method: "GET" }, auth),
    enabled: enabledAuth,
  });
  const suppliersQuery = useQuery({
    queryKey: ["tenant", "masters", activeTenantId, "suppliers", "all"],
    queryFn: () => listMasterRecords(auth, "suppliers", { page: 1, perPage: 100 }),
    enabled: enabledAuth,
  });
  const sgQuery = useQuery({
    queryKey: ["tenant", "substitution-groups", activeTenantId],
    queryFn: () => listSubstitutionGroups(auth),
    enabled: enabledAuth,
  });

  const existing = itemQuery.data?.data;
  const markDirty = () => setIsDirty(true);

  useEffect(() => {
    if (!existing || hydratedId === existing.id) return;
    setSku(mode === "edit" ? existing.sku_code : suggestInventorySku(existing.item_type, existing.name));
    setName(mode === "edit" ? existing.name : `${existing.name} (Salinan)`);
    setItemType(existing.item_type);
    setCategoryId(existing.category_id);
    setUnitId(existing.base_unit_id);
    const cleanCost = existing.cost_visible && existing.reference_unit_cost !== null ? formatCleanDecimal(existing.reference_unit_cost, 2) : "";
    setUnitCost(cleanCost || "0");
    setPackSize(formatCleanDecimal(existing.preferred_supplier_pack_size ?? existing.pack_size_base_qty, 2) || "1");
    if (existing.cost_visible && existing.preferred_supplier_pack_price) {
      setPackPrice(formatCleanDecimal(existing.preferred_supplier_pack_price, 2));
      setPriceInputMode("pack");
    } else if (existing.cost_visible && existing.reference_unit_cost !== null && Number(existing.pack_size_base_qty) > 1 && Number(existing.reference_unit_cost) > 0) {
      setPackPrice(formatCleanDecimal(multiplyDecimalExact(existing.reference_unit_cost, existing.pack_size_base_qty), 0));
      setPriceInputMode("pack");
    } else {
      setPackPrice("");
      setPriceInputMode("unit");
    }
    setMinStock(formatCleanDecimal(existing.min_stock_alert, 2) || "0");
    setShelfLife(existing.default_shelf_life_days != null ? String(existing.default_shelf_life_days) : "");
    setGramsPerUnit(formatCleanDecimal(existing.grams_per_base_unit, 2));
    setPrefSupplierId(existing.preferred_supplier_id ?? "");
    setSubRows(mapSubRows(existing));
    setImageAssetId(existing.image_asset_id ?? null);
    setImageUrl(existing.image_url ?? null);
    setImageTitle(existing.name);
    setClearImage(false);
    setIsDirty(mode === "create" && Boolean(duplicateId));
    setHydratedId(existing.id);
  }, [existing, hydratedId, mode, duplicateId]);

  useEffect(() => {
    const trimmed = sku.trim();
    if (!trimmed || !enabledAuth) { setSkuStatus({ state: "idle" }); return; }
    let cancelled = false;
    setSkuStatus({ state: "checking" });
    const t = window.setTimeout(async () => {
      try {
        const res = await checkInventoryItemSku(auth, trimmed, mode === "edit" ? itemId : undefined);
        if (cancelled) return;
        const d = res.data;
        setSkuStatus(d.is_available ? { state: "ok", text: "Kode SKU unik & tersedia" } : { state: "taken", text: `Sudah dipakai oleh "${d.conflict_label ?? trimmed}"` });
      } catch {
        if (!cancelled) setSkuStatus({ state: "idle" });
      }
    }, 350);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [sku, auth, enabledAuth, mode, itemId]);

  const handleUploadPhoto = useCallback(
    (file: File, onProgress?: (percent: number) => void) => uploadPublicImage(auth, file, "PRODUCT_IMAGE", onProgress),
    [auth],
  );

  const selectedUnit = (unitsQuery.data?.data ?? []).find((u) => u.id === unitId);
  const unitCode = (selectedUnit?.code ?? existing?.base_unit_code ?? "unit").trim();
  const isGramUnit = ["gr", "g", "gram"].includes(unitCode.toLowerCase());
  const selectedSupplier = (suppliersQuery.data?.data ?? []).find((s) => s.id === prefSupplierId);
  const selectedSupplierName = selectedSupplier ? String(selectedSupplier.name) : null;
  const computedPreviewUnitCost =
    priceInputMode === "pack"
      ? computePackUnitCostPreview(packPrice, packSize)
      : Number(unitCost) >= 0 && unitCost.trim() !== ""
        ? Number(unitCost)
        : null;

  const saveMut = useMutation({
    mutationFn: () => {
      if (!categoryId || !unitId) throw new Error("Kategori dan Satuan Dasar wajib dipilih.");
      if (skuStatus.state === "taken") throw new Error("Kode SKU sudah digunakan item lain.");
      const usingPackPrice = perms.canViewCosts && priceInputMode === "pack" && packPrice.trim() !== "";
      const effectiveRefCost = usingPackPrice ? String(computePackUnitCostPreview(packPrice, packSize) ?? 0) : unitCost.trim() || "0";
      const validMemberships = subRows
        .filter((r) => r.substitution_group_id.trim().length > 0)
        .map((r) => ({
          substitution_group_id: r.substitution_group_id,
          substitution_ratio: r.substitution_ratio.trim() || "1",
          quality_tier: r.quality_tier,
          is_default: r.is_default,
          compatibility_note: r.compatibility_note.trim() || null,
        }));
      const payload = {
        sku_code: sku.trim(),
        name: name.trim(),
        item_type: itemType,
        category_id: categoryId,
        base_unit_id: unitId,
        reference_unit_cost: !perms.canViewCosts && mode === "edit" ? undefined : effectiveRefCost,
        pack_size_base_qty: packSize.trim() || "1",
        pack_price: usingPackPrice ? packPrice.trim() : null,
        sync_supplier_quote: usingPackPrice && Boolean(prefSupplierId) && syncSupplierQuote,
        min_stock_alert: minStock.trim() || "0",
        default_shelf_life_days: shelfLife.trim() ? Number(shelfLife.trim()) : null,
        clear_shelf_life: mode === "edit" && !shelfLife.trim(),
        purchase_unit_id: existing?.purchase_unit_id ?? null,
        default_storage_location_id: existing?.default_storage_location_id ?? null,
        substitution_memberships: validMemberships,
        grams_per_base_unit: isGramUnit ? "1" : gramsPerUnit.trim() || null,
        clear_grams_per_base_unit: mode === "edit" && !isGramUnit && !gramsPerUnit.trim(),
        preferred_supplier_id: prefSupplierId || null,
        clear_preferred_supplier: mode === "edit" && !prefSupplierId,
        image_asset_id: clearImage ? null : imageAssetId,
        clear_image: mode === "edit" ? clearImage : undefined,
      };
      return mode === "edit" && itemId ? updateInventoryItem(auth, itemId, payload) : createInventoryItem(auth, payload);
    },
    onSuccess: (res) => {
      setIsDirty(false);
      for (const key of ["inventory-items", "inventory-items-summary", "inventory", "price-intel", "substitution-groups"]) {
        void qc.invalidateQueries({ queryKey: ["tenant", key] });
      }
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-item-detail", activeTenantId, itemId] });
      if (mode === "edit" && res?.data) {
        if (res.data.cost_visible && res.data.reference_unit_cost !== null) setUnitCost(formatCleanDecimal(res.data.reference_unit_cost, 2) || "0");
        setImageAssetId(res.data.image_asset_id ?? null);
        setImageUrl(res.data.image_url ?? null);
        setClearImage(false);
      }
      setFeedback({ kind: "success", text: mode === "edit" ? "Item persediaan berhasil diperbarui." : "Item persediaan berhasil ditambahkan." });
      if (mode === "create") router.push("/catalog?tab=items");
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan item." }),
  });

  if (!enabledAuth) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola bahan & kemasan." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">Masuk ke Craftelist →</Link>
      </SurfaceCard>
    );
  }
  if (mode === "edit" && itemQuery.isLoading) return <SkeletonBlock className="h-80 w-full" />;
  if (mode === "edit" && itemQuery.isError) return <ErrorState message={itemQuery.error.message} onRetry={() => void itemQuery.refetch()} />;
  if (mode === "edit" && !itemQuery.isLoading && !existing) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Item tidak ditemukan" description="Item persediaan mungkin telah dihapus." />
        <Link href="/catalog?tab=items" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold">← Kembali ke Katalog</Link>
      </SurfaceCard>
    );
  }

  const catName = (catsQuery.data?.data ?? []).find((c) => c.id === categoryId)?.name ?? "-";
  const unitLabel = formatFriendlyUnitLabel(selectedUnit?.code ?? existing?.base_unit_code, selectedUnit?.name ?? existing?.base_unit_name);
  const canSubmit = Boolean(categoryId && unitId) && skuStatus.state !== "taken";

  return (
    <div ref={scrollRef} className={isFullscreen ? "fixed inset-0 z-50 space-y-4 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "space-y-4"}>
      <CatalogStickyBar
        backHref="/catalog?tab=items"
        backLabel="Kembali ke Bahan & Kemasan"
        title={mode === "edit" ? `Edit Item: ${existing?.name ?? ""}` : "Tambah Bahan / Kemasan / Sub-Resep"}
        badgeLabel={perms.canManageCatalog ? "Mode Edit" : "Hanya Baca"}
        badgeTone={perms.canManageCatalog ? "info" : "warning"}
        isDirty={isDirty}
        isSaving={saveMut.isPending}
        canSave={perms.canManageCatalog && canSubmit}
        saveLabel={mode === "edit" ? "Simpan Perubahan" : "Simpan Item"}
        formId="inventory-item-form"
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        scrollContainerRef={scrollRef}
      />

      {!perms.isLoading && !perms.canManageCatalog ? (
        <NoticeCallout tone="warning" title="Mode Hanya Baca (RBAC)">
          Peran Anda tidak memiliki izin mengubah data katalog. Hubungi Owner di Pengaturan Staf &amp; RBAC untuk mengatur akses.
        </NoticeCallout>
      ) : null}
      {catsQuery.isError ? <ErrorState message={catsQuery.error.message} onRetry={() => void catsQuery.refetch()} /> : null}
      {unitsQuery.isError ? <ErrorState message={unitsQuery.error.message} onRetry={() => void unitsQuery.refetch()} /> : null}
      {suppliersQuery.isError ? <ErrorState message={suppliersQuery.error.message} onRetry={() => void suppliersQuery.refetch()} /> : null}
      {sgQuery.isError ? <ErrorState message={sgQuery.error.message} onRetry={() => void sgQuery.refetch()} /> : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <form id="inventory-item-form" onSubmit={(e: FormEvent) => { e.preventDefault(); setFeedback(null); saveMut.mutate(); }} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div ref={sidebarSync.leftRef} className="min-w-0">
          <fieldset disabled={!perms.canManageCatalog} className="min-w-0 space-y-4">
            <InventoryItemIdentityCard
              auth={auth}
              itemId={itemId}
              sku={sku}
              name={name}
              itemType={itemType}
              categoryId={categoryId}
              unitId={unitId}
              unitCode={unitCode}
              isGramUnit={isGramUnit}
              gramsPerUnit={gramsPerUnit}
              prefSupplierId={prefSupplierId}
              skuStatus={skuStatus}
              categories={catsQuery.data?.data ?? []}
              units={unitsQuery.data?.data ?? []}
              suppliers={suppliersQuery.data?.data ?? []}
              substitutionGroups={sgQuery.data?.data ?? []}
              subRows={subRows}
              onChangeSku={(v) => { setSku(v); markDirty(); }}
              onChangeName={(v) => { setName(v); markDirty(); }}
              onChangeItemType={(v) => { setItemType(v); markDirty(); }}
              onChangeCategoryId={(v) => { setCategoryId(v); markDirty(); }}
              onChangeUnitId={(v) => { setUnitId(v); markDirty(); }}
              onChangePrefSupplierId={(v) => { setPrefSupplierId(v); markDirty(); }}
              onChangeGramsPerUnit={(v) => { setGramsPerUnit(v); markDirty(); }}
              onChangeSubRows={(next) => { setSubRows(next); markDirty(); }}
            />

            {perms.canViewCosts ? (
              <ItemPackPriceCalculator
                unitCode={unitCode}
                priceInputMode={priceInputMode}
                onChangeMode={(m) => { setPriceInputMode(m); markDirty(); }}
                packPrice={packPrice}
                onChangePackPrice={(v) => { setPackPrice(v); markDirty(); }}
                packSize={packSize}
                onChangePackSize={(v) => { setPackSize(v); markDirty(); }}
                unitCost={unitCost}
                onChangeUnitCost={(v) => { setUnitCost(v); markDirty(); }}
                minStock={minStock}
                onChangeMinStock={(v) => { setMinStock(v); markDirty(); }}
                shelfLife={shelfLife}
                onChangeShelfLife={(v) => { setShelfLife(v); markDirty(); }}
                preferredSupplierName={selectedSupplierName}
                syncSupplierQuote={syncSupplierQuote}
                onChangeSyncSupplierQuote={(v) => { setSyncSupplierQuote(v); markDirty(); }}
              />
            ) : (
              <NoticeCallout tone="info" title="Biaya &amp; Harga Beli Terkunci (RBAC)">
                Peran Anda tidak memiliki izin melihat biaya modal/HPP (`catalog.view_costs`). Owner dapat mengatur akses di halaman Pengaturan Staf &amp; RBAC.
              </NoticeCallout>
            )}

            <SurfaceCard className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--text)]">3. Foto Bahan / Kemasan (Opsional)</h2>
                <span className="text-[11px] text-[var(--text-muted)]">Tampil di katalog, pembelian &amp; lot FEFO</span>
              </div>
              <TenantImageUploadField
                auth={auth}
                mediaKind="PRODUCT_IMAGE"
                selectedAssetId={imageAssetId}
                visibility="public_media_assets"
                valueUrl={imageUrl}
                valueLabel={imageTitle || name || "Foto item"}
                helperText="Format JPEG, PNG, atau WebP. Disimpan ke penyimpanan publik."
                maxFileSizeMB={5}
                allowedMimeTypes={[...ALLOWED_PUBLIC_IMAGE_MIMES]}
                disabled={saveMut.isPending || !perms.canManageCatalog}
                onUpload={handleUploadPhoto}
                onUploaded={(res) => { setImageAssetId(res.id); setImageUrl(res.url); setImageTitle(res.title ?? name ?? "Foto item"); setClearImage(false); markDirty(); setFeedback({ kind: "success", text: "Foto terunggah. Klik Simpan untuk menerapkan ke item." }); }}
                onRemove={imageAssetId ? () => { setImageAssetId(null); setImageUrl(null); setClearImage(true); markDirty(); } : undefined}
              />
            </SurfaceCard>

            {mode === "edit" && itemId && perms.canViewCosts ? (
              <ItemSupplierQuotesPanel
                itemId={itemId}
                auth={auth}
                defaultPackSize={packSize}
                preferredSupplierId={prefSupplierId}
                canManageCatalog={perms.canManageCatalog}
                onSetPreferredSupplier={(supId, q) => { setPrefSupplierId(supId); setPackPrice(formatCleanDecimal(q.pack_price, 2)); setPackSize(formatCleanDecimal(q.pack_size_base_qty, 2)); setPriceInputMode("pack"); markDirty(); setFeedback({ kind: "success", text: `${q.supplier_name} dipilih sebagai Pemasok Utama. Klik Simpan Perubahan untuk menyimpan.` }); }}
                onUseAsReference={(q) => { setPackPrice(formatCleanDecimal(q.pack_price, 2)); setPackSize(formatCleanDecimal(q.pack_size_base_qty, 2)); setPriceInputMode("pack"); markDirty(); setFeedback({ kind: "success", text: `Harga dari ${q.supplier_name} dimuat ke kalkulator. Klik Simpan Perubahan untuk menerapkan.` }); }}
              />
            ) : null}
          </fieldset>
        </div>

        <InventoryItemSidebar
          mode={mode}
          itemType={itemType}
          sku={sku}
          name={name}
          catName={catName}
          unitCode={unitCode}
          unitLabel={unitLabel}
          packSize={packSize}
          selectedSupplierName={selectedSupplierName}
          subGroupCount={subRows.filter((r) => r.substitution_group_id).length}
          imageUrl={imageUrl}
          computedPreviewUnitCost={computedPreviewUnitCost}
          canViewCosts={perms.canViewCosts}
          canManageCatalog={perms.canManageCatalog}
          isSaving={saveMut.isPending}
          canSubmit={canSubmit}
          asideStyle={sidebarSync.asideStyle}
          asideScrollCls={sidebarSync.asideScrollCls}
          asideContentRef={sidebarSync.asideContentRef}
        />
      </form>
    </div>
  );
}
