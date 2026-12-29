"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  type StatusTone,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { getInventoryItem } from "@/lib/catalog-api";
import {
  createInventoryItem,
  updateInventoryItem,
  type InventoryItemType,
  type MasterRefItem,
} from "@/lib/f3-api";
import { ALLOWED_PUBLIC_IMAGE_MIMES, uploadPublicImage } from "@/lib/media-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { listMasterRecords } from "@/lib/masters-api";
import { listSubstitutionGroups } from "@/lib/product-studio-api";
import { ItemPriceIntelCard } from "./ItemPriceIntelCard";

const ITEM_TYPE_META: Record<InventoryItemType, { label: string; tone: StatusTone }> = {
  RAW_MATERIAL: { label: "Bahan Baku", tone: "info" },
  PACKAGING: { label: "Kemasan", tone: "neutral" },
  SUB_RECIPE: { label: "Sub-Resep", tone: "warning" },
  FINISHED_GOOD: { label: "Produk Jadi", tone: "success" },
};

const ITEM_TYPE_OPTIONS = (Object.keys(ITEM_TYPE_META) as InventoryItemType[]).map((key) => ({
  value: key,
  label: ITEM_TYPE_META[key].label,
}));

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums";

export function InventoryItemFormPage({
  mode,
  itemId,
}: {
  mode: "create" | "edit";
  itemId?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = useMemo(
    () => ({ token: accessToken, tenantId: activeTenantId }),
    [accessToken, activeTenantId],
  );

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [itemType, setItemType] = useState<InventoryItemType>("RAW_MATERIAL");
  const [categoryId, setCategoryId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [packSize, setPackSize] = useState("1");
  const [minStock, setMinStock] = useState("0");
  const [shelfLife, setShelfLife] = useState("");
  const [gramsPerUnit, setGramsPerUnit] = useState("");
  const [prefSupplierId, setPrefSupplierId] = useState("");
  const [subGroupId, setSubGroupId] = useState("");
  const [subGroup, setSubGroup] = useState("");
  const [imageAssetId, setImageAssetId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageTitle, setImageTitle] = useState<string>("");
  const [clearImage, setClearImage] = useState(false);
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const itemQuery = useQuery({
    queryKey: ["tenant", "inventory-item-detail", activeTenantId, itemId],
    queryFn: () => getInventoryItem(auth, itemId!),
    enabled: mode === "edit" && Boolean(itemId && accessToken && activeTenantId),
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
  const suppliersQuery = useQuery({
    queryKey: ["tenant", "masters", activeTenantId, "suppliers", "all"],
    queryFn: () => listMasterRecords(auth, "suppliers", { page: 1, perPage: 100 }),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const sgQuery = useQuery({
    queryKey: ["tenant", "substitution-groups", activeTenantId],
    queryFn: () => listSubstitutionGroups(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const existing = mode === "edit" ? itemQuery.data?.data : undefined;

  useEffect(() => {
    if (!existing || hydratedId === existing.id) return;
    setSku(existing.sku_code);
    setName(existing.name);
    setItemType(existing.item_type);
    setCategoryId(existing.category_id);
    setUnitId(existing.base_unit_id);
    setUnitCost(String(existing.reference_unit_cost ?? "0"));
    setPackSize(String(existing.pack_size_base_qty ?? "1"));
    setMinStock(String(existing.min_stock_alert ?? "0"));
    setShelfLife(existing.default_shelf_life_days != null ? String(existing.default_shelf_life_days) : "");
    setGramsPerUnit(existing.grams_per_base_unit ?? "");
    setPrefSupplierId(existing.preferred_supplier_id ?? "");
    setSubGroupId(existing.substitution_group_id ?? "");
    setSubGroup(existing.substitution_group ?? "");
    setImageAssetId(existing.image_asset_id ?? null);
    setImageUrl(existing.image_url ?? null);
    setImageTitle(existing.name);
    setClearImage(false);
    setHydratedId(existing.id);
  }, [existing, hydratedId]);

  const handleUploadPhoto = useCallback(
    (file: File, onProgress?: (percent: number) => void) =>
      uploadPublicImage(auth, file, "PRODUCT_IMAGE", onProgress),
    [auth],
  );

  const effectiveCatId = categoryId;
  const effectiveUnitId = unitId;

  const saveMut = useMutation({
    mutationFn: () => {
      if (!effectiveCatId || !effectiveUnitId) {
        throw new Error("Kategori dan Satuan Dasar wajib dipilih.");
      }
      const payload = {
        sku_code: sku.trim(),
        name: name.trim(),
        item_type: itemType,
        category_id: effectiveCatId,
        base_unit_id: effectiveUnitId,
        reference_unit_cost: unitCost.trim() || "0",
        pack_size_base_qty: packSize.trim() || "1",
        min_stock_alert: minStock.trim() || "0",
        default_shelf_life_days: shelfLife.trim() ? Number(shelfLife.trim()) : null,
        purchase_unit_id: existing?.purchase_unit_id ?? null,
        default_storage_location_id: existing?.default_storage_location_id ?? null,
        substitution_group: subGroupId ? null : (subGroup.trim() || null),
        substitution_group_id: subGroupId || null,
        clear_substitution_group: mode === "edit" && !subGroupId && !subGroup.trim(),
        grams_per_base_unit: gramsPerUnit.trim() || null,
        clear_grams_per_base_unit: mode === "edit" && !gramsPerUnit.trim(),
        preferred_supplier_id: prefSupplierId || null,
        clear_preferred_supplier: mode === "edit" && !prefSupplierId,
        image_asset_id: clearImage ? null : imageAssetId,
        clear_image: mode === "edit" ? clearImage : undefined,
      };
      return mode === "edit" && itemId
        ? updateInventoryItem(auth, itemId, payload)
        : createInventoryItem(auth, payload);
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory"] });
      if (mode === "edit" && res?.data) {
        setImageAssetId(res.data.image_asset_id ?? null);
        setImageUrl(res.data.image_url ?? null);
        setClearImage(false);
      }
      setFeedback({
        kind: "success",
        text: mode === "edit" ? "Item persediaan berhasil diperbarui." : "Item persediaan berhasil ditambahkan.",
      });
      if (mode === "create") router.push("/catalog?tab=items");
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan item.",
      }),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola bahan & kemasan." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }
  if (mode === "edit" && itemQuery.isLoading) return <SkeletonBlock className="h-80 w-full" />;
  if (mode === "edit" && itemQuery.isError) return <ErrorState message={itemQuery.error.message} onRetry={() => void itemQuery.refetch()} />;
  if (mode === "edit" && !itemQuery.isLoading && !existing) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Item tidak ditemukan" description="Item persediaan mungkin telah dihapus." />
        <Link href="/catalog?tab=items" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold">
          ← Kembali ke Katalog
        </Link>
      </SurfaceCard>
    );
  }

  const catName = (catsQuery.data?.data ?? []).find((c) => c.id === effectiveCatId)?.name ?? "-";
  const unitName = (unitsQuery.data?.data ?? []).find((u) => u.id === effectiveUnitId)?.name ?? "-";
  const typeMeta = ITEM_TYPE_META[itemType];

  return (
    <div className="space-y-4">
      <div>
        <Link href="/catalog?tab=items" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Bahan &amp; Kemasan
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text)]">
          {mode === "edit" ? `Edit Item: ${existing?.name ?? ""}` : "Tambah Bahan / Kemasan / Sub-Resep"}
        </h1>
      </div>

      {catsQuery.isError ? <ErrorState message={catsQuery.error.message} onRetry={() => void catsQuery.refetch()} /> : null}
      {unitsQuery.isError ? <ErrorState message={unitsQuery.error.message} onRetry={() => void unitsQuery.refetch()} /> : null}
      {suppliersQuery.isError ? <ErrorState message={suppliersQuery.error.message} onRetry={() => void suppliersQuery.refetch()} /> : null}
      {sgQuery.isError ? <ErrorState message={sgQuery.error.message} onRetry={() => void sgQuery.refetch()} /> : null}

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setFeedback(null);
          saveMut.mutate();
        }}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
      >
        <div className="space-y-4">
          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold text-[var(--text)]">1. Identitas Item</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Kode SKU</label>
                <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Contoh: BHN-01" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Nama Item</label>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Tepung Terigu" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
              </div>
              <CraftSelect id="inv-item-type" label="Jenis Item" value={itemType} onChange={(v) => setItemType(v as InventoryItemType)} options={ITEM_TYPE_OPTIONS} />
              <CraftSelect id="inv-item-cat" label="Kategori" value={effectiveCatId} onChange={setCategoryId} placeholder="Pilih kategori" options={(catsQuery.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
              <CraftSelect id="inv-item-unit" label="Satuan Dasar" value={effectiveUnitId} onChange={setUnitId} placeholder="Pilih satuan" options={(unitsQuery.data?.data ?? []).map((u) => ({ value: u.id, label: u.code ? `${u.code} — ${u.name}` : u.name }))} />
              <CraftSelect id="inv-item-sg" label="Grup Substitusi (opsional)" value={subGroupId} onChange={(v) => { setSubGroupId(v); if (!v) setSubGroup(""); }} placeholder="Tanpa grup substitusi" options={[{ value: "", label: "Tanpa grup substitusi" }, ...(sgQuery.data?.data ?? []).map((g) => ({ value: g.id, label: `${g.code} — ${g.name}` }))]} />
              <CraftSelect id="inv-item-pref-sup" label="Pemasok Utama (opsional)" value={prefSupplierId} onChange={setPrefSupplierId} placeholder="Pilih pemasok utama" options={[{ value: "", label: "Tidak ditentukan" }, ...(suppliersQuery.data?.data ?? []).map((s) => ({ value: s.id, label: `${String(s.code)} — ${String(s.name)}` }))]} />
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Berat Gram / Unit Dasar (opsional)</label>
                <input value={gramsPerUnit} onChange={(e) => setGramsPerUnit(e.target.value)} placeholder="Mis. 50 (butir) / 1000 (kg)" className={NUM_INPUT} />
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold text-[var(--text)]">2. Biaya, Stok &amp; Umur Simpan</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Biaya / Unit Dasar (Rp)</label>
                <input value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="0" required className={NUM_INPUT} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Ukuran Kemasan Dasar</label>
                <input value={packSize} onChange={(e) => setPackSize(e.target.value)} placeholder="1" required className={NUM_INPUT} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Batas Peringatan Stok Minimum</label>
                <input value={minStock} onChange={(e) => setMinStock(e.target.value)} placeholder="0" required className={NUM_INPUT} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Umur Simpan Default (hari)</label>
                <input value={shelfLife} onChange={(e) => setShelfLife(e.target.value)} type="number" min={0} placeholder="Opsional" className={NUM_INPUT} />
              </div>
            </div>
          </SurfaceCard>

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
              helperText={
                !imageAssetId && imageUrl
                  ? "Menampilkan foto dari produk tertaut. Unggah foto baru bila ingin memakai foto khusus item ini."
                  : "Format JPEG, PNG, atau WebP. Disimpan ke penyimpanan publik."
              }
              maxFileSizeMB={5}
              allowedMimeTypes={[...ALLOWED_PUBLIC_IMAGE_MIMES]}
              disabled={saveMut.isPending}
              onUpload={handleUploadPhoto}
              onUploaded={(res) => {
                setImageAssetId(res.id);
                setImageUrl(res.url);
                setImageTitle(res.title ?? name ?? "Foto item");
                setClearImage(false);
                setFeedback({ kind: "success", text: "Foto terunggah. Klik Simpan untuk menerapkan ke item." });
              }}
              onRemove={
                imageAssetId
                  ? () => {
                      setImageAssetId(null);
                      setImageUrl(null);
                      setClearImage(true);
                    }
                  : undefined
              }
            />
          </SurfaceCard>
          {mode === "edit" && itemId ? <ItemPriceIntelCard itemId={itemId} auth={auth} /> : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <SurfaceCard className="space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Item</h2>
            <div className="flex items-center gap-3">
              <ItemThumbnail src={imageUrl} alt={name || "Item"} itemType={itemType} size="lg" />
              <div className="min-w-0 space-y-1">
                <StatusBadge label={typeMeta.label} tone={typeMeta.tone} dot />
                {sku ? <p className="font-mono text-xs font-bold text-[var(--primary)]">{sku}</p> : null}
              </div>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Nama</dt><dd className="text-right font-semibold">{name || "-"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Kategori</dt><dd className="text-right font-semibold">{catName}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Satuan</dt><dd className="text-right font-semibold">{unitName}</dd></div>
              <div className="flex justify-between gap-2 border-t border-[var(--border)] pt-2">
                <dt className="text-[var(--text-muted)]">Biaya / Unit</dt>
                <dd className="font-bold"><MoneyText value={unitCost.trim() || "0"} /></dd>
              </div>
            </dl>
            {feedback ? (
              <div className={`rounded-xl border px-3 py-2 text-xs font-medium ${feedback.kind === "error" ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]" : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"}`}>
                {feedback.text}
              </div>
            ) : null}
            <div className="flex flex-col gap-2 pt-1">
              <ActionButton type="submit" disabled={saveMut.isPending || !effectiveCatId || !effectiveUnitId} className="w-full justify-center">
                {saveMut.isPending ? "Menyimpan..." : mode === "edit" ? "Simpan Perubahan" : "Simpan Item"}
              </ActionButton>
              <Link href="/catalog?tab=items" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                Batal
              </Link>
            </div>
          </SurfaceCard>
        </aside>
      </form>
    </div>
  );
}
