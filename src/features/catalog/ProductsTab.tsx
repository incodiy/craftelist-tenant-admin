"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  EmptyState,
  ErrorState,
  MoneyText,
  SafeRichHtml,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import {
  createProductWithRecipe,
  deleteProduct,
  listInventoryItems,
  listProducts,
  type FulfillmentMode,
  type MasterRefItem,
  type ProductDto,
  type RecipeIngredientInput,
} from "@/lib/f3-api";

const MODE_LABELS: Record<FulfillmentMode, string> = {
  HYBRID: "Hybrid (Ready + PO)",
  MADE_TO_STOCK: "Ready Stock",
  MADE_TO_ORDER_PO: "Pre-Order",
};

const CraftEditor = dynamic(
  () => import("@craftelist/ui").then((m) => m.CraftEditor),
  { ssr: false, loading: () => <SkeletonBlock className="h-44 w-full" /> },
);

export function ProductsTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [sku, setSku] = useState("");
  const [variantName, setVariantName] = useState("Reguler");
  const [price, setPrice] = useState("");
  const [mode, setMode] = useState<FulfillmentMode>("HYBRID");
  const [poWeight, setPoWeight] = useState("1");
  const [descHtml, setDescHtml] = useState("");
  const [catId, setCatId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [recName, setRecName] = useState("");
  const [yieldQty, setYieldQty] = useState("1");
  const [multiplier, setMultiplier] = useState("1");
  const [ings, setIngs] = useState<RecipeIngredientInput[]>([
    { inventory_item_id: "", qty_per_base_recipe: "100", scales_with_yield: true, is_packaging: false },
  ]);
  const [deleteTarget, setDeleteTarget] = useState<ProductDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const prodsQuery = useQuery({
    queryKey: ["tenant", "products", auth.tenantId],
    queryFn: () => listProducts(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", auth.tenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const catsQuery = useQuery({
    queryKey: ["tenant", "masters", "categories", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const unitsQuery = useQuery({
    queryKey: ["tenant", "masters", "units", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/units?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const createMut = useMutation({
    mutationFn: () => {
      const validIngs = ings.filter((i) => i.inventory_item_id);
      return createProductWithRecipe(auth, {
        product: {
          category_id: catId || catsQuery.data?.data[0]?.id || "",
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          description: descHtml || null,
          is_preorder_enabled: true,
          is_ready_stock_enabled: true,
          is_published_storefront: true,
        },
        sku_code: sku.trim(),
        variant_name: variantName.trim() || "Reguler",
        base_unit_id: unitId || unitsQuery.data?.data[0]?.id || "",
        selling_price: price.trim(),
        product_fulfillment_mode: mode,
        po_quota_weight: Math.max(1, Number(poWeight) || 1),
        recipe: {
          name: recName.trim() || `Resep ${name.trim()}`,
          base_recipe_multiplier: multiplier.trim() || "1",
          expected_yield_qty: yieldQty.trim() || "1",
          ingredients: validIngs,
        },
      });
    },
    onSuccess: () => {
      setName("");
      setSlug("");
      setSku("");
      setPrice("");
      setDescHtml("");
      setRecName("");
      setFeedback({
        kind: "success",
        text: "Produk beserta varian & resep berhasil dibuat secara atomik.",
      });
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan produk.",
      }),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteProduct(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Produk & seluruh variannya berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus produk.",
      });
    },
  });

  function updateIng(idx: number, patch: Partial<RecipeIngredientInput>) {
    setIngs((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    createMut.mutate();
  }

  const allItems = itemsQuery.data?.data ?? [];

  return (
    <div className="space-y-5">
      <SurfaceCard className="space-y-4">
        <div>
          <h2 className="text-base font-bold">Wizard Produk + Resep Atomik</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Buat produk baru, varian SKU, deskripsi rich-text, dan resep awal dalam satu transaksi atomik.
          </p>
        </div>
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="grid gap-3.5 md:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Nama Produk</label>
              <input value={name} onChange={(e) => { setName(e.target.value); if (!slug) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-")); }} placeholder="Contoh: Brownies Panggang" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Slug URL Storefront</label>
              <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="brownies-panggang" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Kode SKU Varian</label>
              <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Contoh: BCG-REG" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Nama Varian</label>
              <input value={variantName} onChange={(e) => setVariantName(e.target.value)} placeholder="Reguler" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Harga Jual (Rp)</label>
              <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="55000" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 font-mono text-sm tabular-nums" />
            </div>
            <CraftSelect
              id="prod-mode"
              label="Mode Pemenuhan"
              value={mode}
              onChange={(v) => setMode(v as FulfillmentMode)}
              options={[
                { value: "HYBRID", label: "Hybrid (Ready + PO)" },
                { value: "MADE_TO_STOCK", label: "Ready Stock" },
                { value: "MADE_TO_ORDER_PO", label: "Pre-Order Saja" },
              ]}
            />
            <CraftSelect
              id="prod-cat"
              label="Kategori Produk"
              value={catId || catsQuery.data?.data[0]?.id || ""}
              onChange={setCatId}
              options={(catsQuery.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
            />
            <CraftSelect
              id="prod-unit"
              label="Satuan Dasar"
              value={unitId || unitsQuery.data?.data[0]?.id || ""}
              onChange={setUnitId}
              options={(unitsQuery.data?.data ?? []).map((u) => ({
                value: u.id,
                label: u.code ? `${u.code} — ${u.name}` : u.name,
              }))}
            />
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Bobot Kuota PO</label>
              <input value={poWeight} onChange={(e) => setPoWeight(e.target.value)} type="number" min={1} placeholder="1" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 font-mono text-sm tabular-nums" />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[var(--text-muted)]">Deskripsi Produk (ditampilkan di halaman toko online)</p>
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              <CraftEditor height={200} initialContent={descHtml} onChange={({ html }) => setDescHtml(html)} />
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Komponen Resep Awal</p>
            <div className="grid gap-2 sm:grid-cols-3">
              <input value={recName} onChange={(e) => setRecName(e.target.value)} placeholder="Nama resep" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
              <input value={multiplier} onChange={(e) => setMultiplier(e.target.value)} placeholder="Multiplier (mis. 4)" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 font-mono text-sm tabular-nums" />
              <input value={yieldQty} onChange={(e) => setYieldQty(e.target.value)} placeholder="Expected Yield (mis. 5)" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 font-mono text-sm tabular-nums" />
            </div>
            {ings.map((ing, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <CraftSelect
                  value={ing.inventory_item_id}
                  onChange={(v) => updateIng(idx, { inventory_item_id: v })}
                  placeholder="Pilih bahan / sub-resep..."
                  className="min-w-48 flex-1"
                  options={allItems.map((it) => ({ value: it.id, label: `${it.sku_code} — ${it.name}` }))}
                />
                <input value={ing.qty_per_base_recipe} onChange={(e) => updateIng(idx, { qty_per_base_recipe: e.target.value })} placeholder="Qty" required className="min-h-10 w-24 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums" />
                <label className="flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs">
                  <input type="checkbox" checked={ing.is_packaging} onChange={(e) => updateIng(idx, { is_packaging: e.target.checked, scales_with_yield: !e.target.checked })} className="accent-[var(--primary)]" />
                  Kemasan
                </label>
                {ings.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setIngs((p) => p.filter((_, i) => i !== idx))}
                    title="Hapus baris bahan"
                    aria-label="Hapus baris bahan"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ))}
            <ActionButton type="button" variant="secondary" onClick={() => setIngs((p) => [...p, { inventory_item_id: "", qty_per_base_recipe: "1", scales_with_yield: true, is_packaging: false }])}>
              + Tambah Baris Bahan
            </ActionButton>
          </div>

          <ActionButton type="submit" disabled={createMut.isPending}>
            {createMut.isPending ? "Menyimpan..." : "Simpan Produk + Resep"}
          </ActionButton>
          {feedback ? (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                feedback.kind === "error"
                  ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]"
                  : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"
              }`}
            >
              {feedback.text}
            </div>
          ) : null}
        </form>
      </SurfaceCard>

      {catsQuery.isError ? <ErrorState message={catsQuery.error.message} onRetry={() => void catsQuery.refetch()} /> : null}
      {unitsQuery.isError ? <ErrorState message={unitsQuery.error.message} onRetry={() => void unitsQuery.refetch()} /> : null}
      {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}
      {prodsQuery.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {prodsQuery.isError ? <ErrorState message={prodsQuery.error.message} onRetry={() => void prodsQuery.refetch()} /> : null}
      {!prodsQuery.isLoading && !prodsQuery.isError && (prodsQuery.data?.data.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada produk" description="Gunakan wizard di atas untuk membuat produk beserta resep awalnya." />
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {(prodsQuery.data?.data ?? []).map((p) => (
          <SurfaceCard key={p.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">{p.name}</h3>
                <p className="text-xs text-[var(--text-muted)]">/{p.slug}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <StatusBadge label={p.is_published_storefront ? "Aktif" : "Draf"} tone={p.is_published_storefront ? "success" : "neutral"} dot />
                <button
                  type="button"
                  onClick={() => setDeleteTarget(p)}
                  title="Hapus produk"
                  aria-label="Hapus produk"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            {p.description ? (
              <SafeRichHtml html={p.description} className="mt-2 text-xs text-[var(--text-muted)]" />
            ) : null}
            <div className="mt-3 space-y-2">
              {p.variants.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-xs">
                  <div>
                    <span className="font-mono font-semibold">{v.sku_code}</span> — {v.name} ({MODE_LABELS[v.product_fulfillment_mode] ?? v.product_fulfillment_mode})
                  </div>
                  <div className="flex items-center gap-2">
                    <MoneyText value={v.selling_price} />
                    {v.live_hpp_murni_low ? (
                      <span className="text-[var(--text-muted)]">HPP: <MoneyText value={v.live_hpp_murni_low} /></span>
                    ) : null}
                    {v.is_margin_eroded ? <StatusBadge label="Margin Erosi" tone="danger" dot /> : null}
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Produk "${deleteTarget?.name ?? ""}"?`}
        description="Produk dan seluruh variannya akan dinonaktifkan secara aman (soft-delete) tanpa menghapus histori pesanan."
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
