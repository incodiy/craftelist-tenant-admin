"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ArrowLeft,
  CraftSelect,
  EmptyState,
  ErrorState,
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
import { useTenantContextStore } from "@/stores/tenant-context";

const CraftEditor = dynamic(
  () => import("@craftelist/ui").then((m) => m.CraftEditor),
  { ssr: false, loading: () => <SkeletonBlock className="h-44 w-full" /> },
);

const MODE_LABELS: Record<FulfillmentMode, string> = {
  HYBRID: "Hybrid (Ready + PO)",
  MADE_TO_STOCK: "Ready Stock",
  MADE_TO_ORDER_PO: "Pre-Order",
};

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

  const createMut = useMutation({
    mutationFn: () =>
      createProductWithRecipe(auth, {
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
          ingredients: ings.filter((i) => i.inventory_item_id),
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
      router.push("/catalog?tab=products");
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
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]"
      >
        <div className="space-y-4">
          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold text-[var(--text)]">1. Informasi Produk &amp; Varian Utama</h2>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text)]">Nama Produk</label>
                <input value={name} onChange={(e) => { setName(e.target.value); if (!slug) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-")); }} placeholder="Contoh: Brownies Panggang" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text)]">Slug URL Storefront</label>
                <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="brownies-panggang" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm" />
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
              <CraftSelect id="prod-mode" label="Mode Pemenuhan" value={mode} onChange={(v) => setMode(v as FulfillmentMode)} options={(Object.keys(MODE_LABELS) as FulfillmentMode[]).map((k) => ({ value: k, label: MODE_LABELS[k] }))} />
              <CraftSelect id="prod-cat" label="Kategori Produk" value={catId || catsQuery.data?.data[0]?.id || ""} onChange={setCatId} options={(catsQuery.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
              <div className="sm:col-span-2">
                <CraftSelect id="prod-unit" label="Satuan Dasar" value={unitId || unitsQuery.data?.data[0]?.id || ""} onChange={setUnitId} options={(unitsQuery.data?.data ?? []).map((u) => ({ value: u.id, label: u.code ? `${u.code} — ${u.name}` : u.name }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--text)]">Deskripsi Produk (ditampilkan di halaman toko online)</p>
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                <CraftEditor height={200} initialContent={descHtml} onChange={({ html }) => setDescHtml(html)} />
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)]">2. Komponen Resep Awal</h2>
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
            <StatusBadge label={MODE_LABELS[mode]} tone="info" dot />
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
              <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 px-3 py-2 text-xs font-medium text-[var(--danger-fg)]">
                {feedback.text}
              </div>
            ) : null}
            <div className="flex flex-col gap-2 pt-1">
              <ActionButton type="submit" disabled={createMut.isPending} className="w-full justify-center">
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
