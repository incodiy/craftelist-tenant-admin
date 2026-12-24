"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  EmptyState,
  ErrorState,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  cloneRecipe,
  createRecipe,
  listInventoryItems,
  listRecipes,
  updateRecipe,
  type RecipeDto,
  type RecipeIngredientInput,
} from "@/lib/f3-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type RecipeRow = RecipeDto & Record<string, unknown>;

export function RecipesManager() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [editingId, setEditingId] = useState<string | null>(null);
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

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setMult("1");
    setYieldQty("1");
    setIngs([{ inventory_item_id: "", qty_per_base_recipe: "100", scales_with_yield: true, is_packaging: false }]);
  };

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

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        output_inventory_item_id: outputId || itemsQuery.data?.data[0]?.id || "",
        name: name.trim(),
        base_recipe_multiplier: mult.trim() || "1",
        expected_yield_qty: yieldQty.trim() || "1",
        ingredients: ings.filter((i) => i.inventory_item_id),
      };
      return editingId
        ? updateRecipe(auth, editingId, payload)
        : createRecipe(auth, payload);
    },
    onSuccess: () => {
      const wasEditing = Boolean(editingId);
      resetForm();
      setMsg(wasEditing ? "Resep berhasil diperbarui." : "Resep berhasil disimpan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menyimpan resep."),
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
      setMsg("Resep berhasil diduplikasi.");
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menduplikasi resep."),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola resep & BOM." />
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
  const itemOptions = allItems.map((it) => ({
    value: it.id,
    label: `${it.sku_code} — ${it.name}`,
  }));
  const recipes = recipesQuery.data?.data ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">Resep &amp; BOM</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Susun komposisi resep, sub-resep, dan duplikasi resep untuk varian baru secara aman.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total Resep Aktif" value={recipes.length} tone="neutral" loading={recipesQuery.isLoading} />
        <StatCard
          label="Resep dengan Sub-Resep"
          value={recipes.filter((r) => r.ingredients.some((i) => i.item_type === "SUB_RECIPE")).length}
          tone="warning"
          loading={recipesQuery.isLoading}
        />
        <StatCard label="Bahan Tersedia" value={allItems.length} tone="info" loading={itemsQuery.isLoading} />
      </div>

      <SurfaceCard className={`space-y-3 ${editingId ? "border-[var(--primary)]/45" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--text)]">
            {editingId ? "Edit Resep" : "Buat Resep Baru"}
          </h2>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-elevated)]"
            >
              Batal Edit
            </button>
          ) : null}
        </div>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setMsg(null);
            saveMut.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid gap-3 md:grid-cols-4 md:items-end">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text)]">Nama Resep</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Brownies Klasik" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </div>
            <CraftSelect id="recipe-output" label="Item Output" value={outputId || allItems[0]?.id || ""} onChange={setOutputId} options={itemOptions} />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text)]">Skala (x)</label>
              <input value={mult} onChange={(e) => setMult(e.target.value)} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text)]">Hasil (Yield)</label>
              <input value={yieldQty} onChange={(e) => setYieldQty(e.target.value)} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            {ings.map((ing, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <CraftSelect
                  value={ing.inventory_item_id}
                  onChange={(v) => updateIng(idx, { inventory_item_id: v })}
                  placeholder="Pilih bahan / sub-resep..."
                  className="min-w-60 flex-1"
                  options={itemOptions}
                />
                <input value={ing.qty_per_base_recipe} onChange={(e) => updateIng(idx, { qty_per_base_recipe: e.target.value })} placeholder="Qty" required className="min-h-10 w-24 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs" />
                <label className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 text-xs font-medium">
                  <input type="checkbox" checked={ing.is_packaging} onChange={(e) => updateIng(idx, { is_packaging: e.target.checked, scales_with_yield: !e.target.checked })} className="accent-[var(--primary)]" />
                  Kemasan
                </label>
                {ings.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setIngs((p) => p.filter((_, i) => i !== idx))}
                    className="h-10 rounded-xl border border-[var(--danger)]/30 px-2.5 text-xs font-semibold text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <ActionButton type="button" variant="secondary" onClick={() => setIngs((p) => [...p, { inventory_item_id: "", qty_per_base_recipe: "1", scales_with_yield: true, is_packaging: false }])}>
              + Tambah Bahan
            </ActionButton>
            <ActionButton type="submit" disabled={saveMut.isPending}>
              {saveMut.isPending ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Simpan Resep"}
            </ActionButton>
          </div>
        </form>
        {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}
      </SurfaceCard>

      {cloneSourceId ? (
        <SurfaceCard className="space-y-3 border-[var(--primary)]/35">
          <h3 className="text-sm font-bold">Duplikasi Resep</h3>
          <form onSubmit={(e: FormEvent) => { e.preventDefault(); cloneMut.mutate(); }} className="flex flex-wrap items-end gap-2">
            <input value={cloneName} onChange={(e) => setCloneName(e.target.value)} placeholder="Nama resep baru" required className="min-h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            <CraftSelect value={cloneTarget || allItems[0]?.id || ""} onChange={setCloneTarget} className="w-60" options={itemOptions} />
            <ActionButton type="submit" disabled={cloneMut.isPending} className="min-h-10">Duplikasi</ActionButton>
            <ActionButton type="button" variant="secondary" onClick={() => setCloneSourceId(null)} className="min-h-10">Batal</ActionButton>
          </form>
        </SurfaceCard>
      ) : null}

      {recipesQuery.isError ? <ErrorState message={recipesQuery.error.message} onRetry={() => void recipesQuery.refetch()} /> : null}

      <CraftTable<RecipeRow>
        tableId="tenant-recipes-table"
        tier="enterprise"
        language="id"
        data={recipes as RecipeRow[]}
        isLoading={recipesQuery.isLoading}
        searchPlaceholder="Cari nama resep..."
        emptyMessage="Belum ada resep. Buat resep baru melalui formulir di atas."
        enableExport
        exportFilename="craftelist-recipes"
        enableColumnToggle
        onRefresh={() => void recipesQuery.refetch()}
        columns={[
          {
            key: "name",
            label_id: "Nama Resep",
            label_en: "Recipe Name",
            sortable: true,
            render: (_v, row) => (
              <div>
                <p className="text-xs font-bold text-[var(--text)]">{row.name}</p>
                <p className="text-[11px] text-[var(--text-muted)]">Versi {row.version} · {row.ingredients.length} komponen bahan</p>
              </div>
            ),
          },
          {
            key: "base_recipe_multiplier",
            label_id: "Skala / Hasil",
            label_en: "Scale / Yield",
            render: (_v, row) => (
              <span className="font-mono text-xs tabular-nums">
                {row.base_recipe_multiplier}x → {row.expected_yield_qty}
              </span>
            ),
          },
          {
            key: "ingredients",
            label_id: "Jenis Komponen",
            label_en: "Components",
            render: (_v, row) => (
              <div className="flex flex-wrap gap-1">
                {row.ingredients.some((i) => i.item_type === "SUB_RECIPE") ? (
                  <StatusBadge label="Sub-Resep" tone="warning" dot />
                ) : null}
                {row.ingredients.some((i) => i.is_packaging) ? (
                  <StatusBadge label="Kemasan" tone="neutral" />
                ) : (
                  <StatusBadge label="Bahan Baku" tone="info" />
                )}
              </div>
            ),
          },
        ]}
        actions={(row) => (
          <div className="flex flex-nowrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEditingId(row.id);
                setName(row.name);
                setOutputId(row.output_inventory_item_id);
                setMult(String(row.base_recipe_multiplier ?? "1"));
                setYieldQty(String(row.expected_yield_qty ?? "1"));
                setIngs(
                  row.ingredients.length > 0
                    ? row.ingredients.map((i) => ({
                        inventory_item_id: i.inventory_item_id,
                        qty_per_base_recipe: String(i.qty_per_base_recipe ?? "1"),
                        scales_with_yield: Boolean(i.scales_with_yield),
                        is_packaging: Boolean(i.is_packaging),
                      }))
                    : [{ inventory_item_id: "", qty_per_base_recipe: "1", scales_with_yield: true, is_packaging: false }],
                );
                setMsg(null);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)]"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                setCloneSourceId(row.id);
                setCloneName(`${row.name} (Salinan)`);
              }}
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold hover:bg-[var(--surface-elevated)]"
            >
              Duplikasi
            </button>
            <Link
              href={`/hpp-simulator?recipeId=${row.id}`}
              className="inline-flex h-8 items-center rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-semibold text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
            >
              Simulasi HPP
            </Link>
          </div>
        )}
      />
    </div>
  );
}
