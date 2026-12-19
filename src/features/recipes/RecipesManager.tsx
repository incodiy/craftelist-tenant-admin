"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  cloneRecipe,
  createRecipe,
  listInventoryItems,
  listRecipes,
  type RecipeIngredientInput,
} from "@/lib/f3-api";
import { useTenantContextStore } from "@/stores/tenant-context";

export function RecipesManager() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [name, setName] = useState("");
  const [outputId, setOutputId] = useState("");
  const [mult, setMult] = useState("1");
  const [yieldQty, setYieldQty] = useState("1");
  const [ings, setIngs] = useState<RecipeIngredientInput[]>([
    { inventory_item_id: "", qty_per_base_recipe: "100", scales_with_yield: true, is_packaging: false },
  ]);
  const [cloneSourceId, setCloneSourceId] = useState<string | null>(null);
  const [cloneName, setCloneName] = useState("");
  const [cloneTarget, setCloneTarget] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const recipesQuery = useQuery({
    queryKey: ["tenant", "recipes", activeTenantId],
    queryFn: () => listRecipes(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", activeTenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const createMut = useMutation({
    mutationFn: () =>
      createRecipe(auth, {
        output_inventory_item_id: outputId || itemsQuery.data?.data[0]?.id || "",
        name: name.trim(),
        base_recipe_multiplier: mult.trim() || "1",
        expected_yield_qty: yieldQty.trim() || "1",
        ingredients: ings.filter((i) => i.inventory_item_id),
      }),
    onSuccess: () => {
      setName("");
      setMsg("Resep BOM berhasil disimpan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal membuat resep."),
  });

  const cloneMut = useMutation({
    mutationFn: () =>
      cloneRecipe(auth, cloneSourceId ?? "", {
        new_name: cloneName.trim(),
        target_output_inventory_item_id: cloneTarget || itemsQuery.data?.data[0]?.id || "",
      }),
    onSuccess: () => {
      setCloneSourceId(null);
      setCloneName("");
      setMsg("Resep berhasil dikloning.");
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal mengkloning resep."),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan <Link href="/login" className="font-semibold text-[var(--primary)] underline">masuk terlebih dahulu</Link> untuk mengelola resep BOM.
        </p>
      </SurfaceCard>
    );
  }

  function updateIng(idx: number, patch: Partial<RecipeIngredientInput>) {
    setIngs((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  const allItems = itemsQuery.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Resep & BOM (1-Level Sub-Recipe)</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Susun resep produksi, sub-recipe 1 level, dan kloning resep untuk varian baru secara aman.
        </p>
      </div>

      <SurfaceCard>
        <h2 className="text-base font-semibold">Buat Resep Baru</h2>
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); setMsg(null); createMut.mutate(); }} className="mt-3 space-y-3">
          <div className="grid gap-3 md:grid-cols-4">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama resep" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
            <select value={outputId || allItems[0]?.id || ""} onChange={(e) => setOutputId(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
              {allItems.map((it) => <option key={it.id} value={it.id}>{it.sku_code} — {it.name} ({it.item_type})</option>)}
            </select>
            <input value={mult} onChange={(e) => setMult(e.target.value)} placeholder="Multiplier (mis. 4)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
            <input value={yieldQty} onChange={(e) => setYieldQty(e.target.value)} placeholder="Yield (mis. 5)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          </div>
          {ings.map((ing, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-2">
              <select value={ing.inventory_item_id} onChange={(e) => updateIng(idx, { inventory_item_id: e.target.value })} required className="min-w-52 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs">
                <option value="">Pilih bahan / sub-recipe...</option>
                {allItems.map((it) => <option key={it.id} value={it.id}>{it.sku_code} — {it.name} ({it.item_type})</option>)}
              </select>
              <input value={ing.qty_per_base_recipe} onChange={(e) => updateIng(idx, { qty_per_base_recipe: e.target.value })} placeholder="Qty" required className="w-24 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs" />
              <label className="flex items-center gap-1 text-xs">
                <input type="checkbox" checked={ing.is_packaging} onChange={(e) => updateIng(idx, { is_packaging: e.target.checked, scales_with_yield: !e.target.checked })} />
                Kemasan
              </label>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <ActionButton type="button" variant="secondary" onClick={() => setIngs((p) => [...p, { inventory_item_id: "", qty_per_base_recipe: "1", scales_with_yield: true, is_packaging: false }])}>
              + Tambah Bahan
            </ActionButton>
            <ActionButton type="submit" disabled={createMut.isPending}>Simpan Resep</ActionButton>
          </div>
        </form>
        {msg ? <p className="mt-3 text-xs font-medium text-[var(--primary)]">{msg}</p> : null}
      </SurfaceCard>

      {cloneSourceId ? (
        <SurfaceCard>
          <h3 className="text-sm font-semibold">Clone Resep</h3>
          <form onSubmit={(e: FormEvent) => { e.preventDefault(); cloneMut.mutate(); }} className="mt-3 flex flex-wrap gap-2">
            <input value={cloneName} onChange={(e) => setCloneName(e.target.value)} placeholder="Nama resep hasil clone" required className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
            <select value={cloneTarget || allItems[0]?.id || ""} onChange={(e) => setCloneTarget(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
              {allItems.map((it) => <option key={it.id} value={it.id}>{it.sku_code} — {it.name}</option>)}
            </select>
            <ActionButton type="submit" disabled={cloneMut.isPending}>Konfirmasi Clone</ActionButton>
            <ActionButton type="button" variant="secondary" onClick={() => setCloneSourceId(null)}>Batal</ActionButton>
          </form>
        </SurfaceCard>
      ) : null}

      {recipesQuery.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {recipesQuery.isError ? <ErrorState message={recipesQuery.error.message} onRetry={() => void recipesQuery.refetch()} /> : null}
      {!recipesQuery.isLoading && !recipesQuery.isError && (recipesQuery.data?.data.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada resep" description="Buat resep baru atau gunakan Wizard Produk + Resep di halaman Katalog." />
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {(recipesQuery.data?.data ?? []).map((r) => (
          <SurfaceCard key={r.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">{r.name}</h3>
                <p className="text-xs text-[var(--text-muted)]">v{r.version} · {r.base_recipe_multiplier}x → Yield {r.expected_yield_qty}</p>
              </div>
              <div className="flex gap-2">
                <ActionButton variant="secondary" onClick={() => { setCloneSourceId(r.id); setCloneName(`${r.name} (Clone)`); }}>
                  Clone
                </ActionButton>
                <Link href={`/hpp-simulator?recipeId=${r.id}`} className="rounded-xl bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-white">
                  Simulasi HPP
                </Link>
              </div>
            </div>
            <div className="mt-3 space-y-1 text-xs">
              {r.ingredients.map((i) => (
                <div key={i.inventory_item_id} className="flex items-center justify-between rounded-lg bg-[var(--surface-elevated)] px-2.5 py-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{i.sku_code}</span>
                    <span>{i.item_name}</span>
                    {i.item_type === "SUB_RECIPE" ? <StatusBadge label="SUB" tone="warning" /> : null}
                    {i.is_packaging ? <StatusBadge label="KEMASAN" tone="neutral" /> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{i.qty_per_base_recipe}</span>
                    <MoneyText value={i.reference_unit_cost} />
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
