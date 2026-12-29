"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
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
import {
  createRecipe,
  listInventoryItems,
  listRecipes,
  updateRecipe,
  type RecipeIngredientInput,
} from "@/lib/f3-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { listSubstitutionGroups } from "@/lib/product-studio-api";

interface FeedbackState {
  kind: "success" | "error";
  text: string;
}

const DEFAULT_ING: RecipeIngredientInput = {
  inventory_item_id: "",
  qty_per_base_recipe: "100",
  scales_with_yield: true,
  is_packaging: false,
  substitution_group: "",
};

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums";

export function RecipeFormPage({
  mode,
  recipeId,
}: {
  mode: "create" | "edit";
  recipeId?: string;
}) {
  const router = useRouter();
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
  const [estPrepMinutes, setEstPrepMinutes] = useState("0");
  const [bakeLossPct, setBakeLossPct] = useState("0");
  const [laborLow, setLaborLow] = useState("20");
  const [laborHigh, setLaborHigh] = useState("30");
  const [opsLow, setOpsLow] = useState("10");
  const [opsHigh, setOpsHigh] = useState("20");
  const [riskPct, setRiskPct] = useState("5");
  const [profitLow, setProfitLow] = useState("30");
  const [profitHigh, setProfitHigh] = useState("50");
  const [ings, setIngs] = useState<RecipeIngredientInput[]>([{ ...DEFAULT_ING }]);
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", activeTenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const recipesQuery = useQuery({
    queryKey: ["tenant", "recipes", activeTenantId],
    queryFn: () => listRecipes(auth),
    enabled: mode === "edit" && Boolean(accessToken && activeTenantId),
  });
  const sgQuery = useQuery({
    queryKey: ["tenant", "substitution-groups", activeTenantId],
    queryFn: () => listSubstitutionGroups(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const existingRecipe = useMemo(() => {
    if (mode !== "edit" || !recipeId) return undefined;
    return (recipesQuery.data?.data ?? []).find((r) => r.id === recipeId);
  }, [mode, recipeId, recipesQuery.data]);

  useEffect(() => {
    if (!existingRecipe || hydratedId === existingRecipe.id) return;
    setName(existingRecipe.name);
    setOutputId(existingRecipe.output_inventory_item_id);
    setMult(String(existingRecipe.base_recipe_multiplier ?? "1"));
    setYieldQty(String(existingRecipe.expected_yield_qty ?? "1"));
    setEstPrepMinutes(String(existingRecipe.estimated_prep_minutes ?? 0));
    setBakeLossPct(String(existingRecipe.bake_loss_pct ?? "0"));
    setLaborLow(String(existingRecipe.labor_low_pct ?? "20"));
    setLaborHigh(String(existingRecipe.labor_high_pct ?? "30"));
    setOpsLow(String(existingRecipe.ops_low_pct ?? "10"));
    setOpsHigh(String(existingRecipe.ops_high_pct ?? "20"));
    setRiskPct(String(existingRecipe.risk_pct ?? "5"));
    setProfitLow(String(existingRecipe.profit_low_pct ?? "30"));
    setProfitHigh(String(existingRecipe.profit_high_pct ?? "50"));
    setIngs(
      existingRecipe.ingredients.length > 0
        ? existingRecipe.ingredients.map((i) => ({
            inventory_item_id: i.inventory_item_id,
            qty_per_base_recipe: String(i.qty_per_base_recipe ?? "1"),
            scales_with_yield: Boolean(i.scales_with_yield),
            is_packaging: Boolean(i.is_packaging),
            substitution_group: i.substitution_group ?? "",
            substitution_group_id: i.substitution_group_id ?? "",
          }))
        : [{ ...DEFAULT_ING }],
    );
    setHydratedId(existingRecipe.id);
  }, [existingRecipe, hydratedId]);

  const allItems = itemsQuery.data?.data ?? [];
  const effectiveOutputId = outputId || allItems[0]?.id || "";
  const outputItem = allItems.find((it) => it.id === effectiveOutputId);
  const isSubRecipeOutput = outputItem?.item_type === "SUB_RECIPE";

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        output_inventory_item_id: effectiveOutputId,
        name: name.trim(),
        base_recipe_multiplier: mult.trim() || "1",
        expected_yield_qty: yieldQty.trim() || "1",
        estimated_prep_minutes: Math.max(0, Math.min(10080, Math.floor(Number(estPrepMinutes) || 0))),
        bake_loss_pct: bakeLossPct.trim() || "0",
        labor_low_pct: laborLow.trim() || "20",
        labor_high_pct: laborHigh.trim() || "30",
        ops_low_pct: opsLow.trim() || "10",
        ops_high_pct: opsHigh.trim() || "20",
        risk_pct: riskPct.trim() || "5",
        profit_low_pct: profitLow.trim() || "30",
        profit_high_pct: profitHigh.trim() || "50",
        ingredients: ings
          .filter((i) => i.inventory_item_id)
          .map((i) => ({
            ...i,
            substitution_group: i.substitution_group_id ? null : (i.substitution_group?.trim() || null),
            substitution_group_id: i.substitution_group_id || null,
          })),
      };
      return mode === "edit" && recipeId
        ? updateRecipe(auth, recipeId, payload)
        : createRecipe(auth, payload);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
      setFeedback({
        kind: "success",
        text: mode === "edit" ? "Resep berhasil diperbarui." : "Resep baru berhasil disimpan.",
      });
      if (mode === "create") {
        router.push("/recipes");
      }
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan resep.",
      }),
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

  if (mode === "edit" && recipesQuery.isLoading) {
    return <SkeletonBlock className="h-96 w-full" />;
  }

  if (mode === "edit" && recipesQuery.isError) {
    return <ErrorState message={recipesQuery.error.message} onRetry={() => void recipesQuery.refetch()} />;
  }

  if (mode === "edit" && !recipesQuery.isLoading && !existingRecipe) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Resep tidak ditemukan" description="Resep yang ingin Anda edit mungkin telah dihapus." />
        <Link href="/recipes" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold">
          ← Kembali ke Daftar Resep
        </Link>
      </SurfaceCard>
    );
  }

  function updateIng(idx: number, patch: Partial<RecipeIngredientInput>) {
    setIngs((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  const outputOptions = allItems.map((it) => ({
    value: it.id,
    label: `${it.sku_code} — ${it.name}`,
  }));

  const ingredientOptions = allItems
    .filter((it) => it.id !== effectiveOutputId)
    .filter((it) => !(isSubRecipeOutput && it.item_type === "SUB_RECIPE"))
    .map((it) => ({
      value: it.id,
      label:
        it.item_type === "SUB_RECIPE"
          ? `${it.sku_code} — ${it.name} (Sub-Resep)`
          : `${it.sku_code} — ${it.name}`,
    }));

  const filledIngs = ings.filter((i) => i.inventory_item_id);
  const packCount = filledIngs.filter((i) => i.is_packaging).length;
  const subCount = filledIngs.filter(
    (i) => allItems.find((it) => it.id === i.inventory_item_id)?.item_type === "SUB_RECIPE",
  ).length;
  const previewCost = filledIngs.reduce((sum, ing) => {
    const it = allItems.find((x) => x.id === ing.inventory_item_id);
    const unit = Number(it?.reference_unit_cost ?? "0");
    const qty = Number(ing.qty_per_base_recipe || "0");
    const scaled = ing.scales_with_yield ? qty * Number(mult || "1") : qty;
    return sum + (Number.isFinite(unit * scaled) ? unit * scaled : 0);
  }, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link href="/recipes" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Kembali ke Daftar Resep
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text)]">
            {mode === "edit" ? `Edit Resep: ${existingRecipe?.name ?? ""}` : "Buat Resep Baru"}
          </h1>
        </div>
      </div>

      {itemsQuery.isError ? (
        <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} />
      ) : null}
      {sgQuery.isError ? (
        <ErrorState message={sgQuery.error.message} onRetry={() => void sgQuery.refetch()} />
      ) : null}

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setFeedback(null);
          saveMut.mutate();
        }}
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
      >
        <div className="space-y-4">
          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold text-[var(--text)]">1. Informasi Dasar Resep</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-semibold text-[var(--text)]">Nama Resep</label>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Brownies Klasik" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <CraftSelect id="recipe-output" label="Item Output" value={effectiveOutputId} onChange={setOutputId} options={outputOptions} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Skala Resep (x)</label>
                <input value={mult} onChange={(e) => setMult(e.target.value)} required className={NUM_INPUT} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Hasil (Yield)</label>
                <input value={yieldQty} onChange={(e) => setYieldQty(e.target.value)} required className={NUM_INPUT} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">
                  Estimasi Waktu Produksi Batch (menit)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10080}
                  value={estPrepMinutes}
                  onChange={(e) => setEstPrepMinutes(e.target.value)}
                  placeholder="Mis. 180 menit (mixing + proofing + oven)"
                  className={NUM_INPUT}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">
                  Susut Panggang (%)
                </label>
                <input
                  value={bakeLossPct}
                  onChange={(e) => setBakeLossPct(e.target.value)}
                  placeholder="0 – 99"
                  className={NUM_INPUT}
                />
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <div>
              <h2 className="text-sm font-bold text-[var(--text)]">2. Parameter Overhead &amp; Margin HPP (%)</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Disimpan permanen per resep agar tidak ter-reset saat pengeditan nama atau komposisi bahan.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1"><label className="block text-xs text-[var(--text-muted)]">Tenaga Low (%)</label><input value={laborLow} onChange={(e) => setLaborLow(e.target.value)} className={NUM_INPUT} /></div>
              <div className="space-y-1"><label className="block text-xs text-[var(--text-muted)]">Tenaga High (%)</label><input value={laborHigh} onChange={(e) => setLaborHigh(e.target.value)} className={NUM_INPUT} /></div>
              <div className="space-y-1"><label className="block text-xs text-[var(--text-muted)]">Ops Low (%)</label><input value={opsLow} onChange={(e) => setOpsLow(e.target.value)} className={NUM_INPUT} /></div>
              <div className="space-y-1"><label className="block text-xs text-[var(--text-muted)]">Ops High (%)</label><input value={opsHigh} onChange={(e) => setOpsHigh(e.target.value)} className={NUM_INPUT} /></div>
              <div className="space-y-1"><label className="block text-xs text-[var(--text-muted)]">Risiko (%)</label><input value={riskPct} onChange={(e) => setRiskPct(e.target.value)} className={NUM_INPUT} /></div>
              <div className="space-y-1"><label className="block text-xs text-[var(--text-muted)]">Profit Low (%)</label><input value={profitLow} onChange={(e) => setProfitLow(e.target.value)} className={NUM_INPUT} /></div>
              <div className="space-y-1"><label className="block text-xs text-[var(--text-muted)]">Profit High (%)</label><input value={profitHigh} onChange={(e) => setProfitHigh(e.target.value)} className={NUM_INPUT} /></div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text)]">3. Komposisi Bahan &amp; Kemasan</h2>
              {isSubRecipeOutput ? (
                <StatusBadge label="Output Sub-Resep: bahan sub-resep disembunyikan (maks. 1 level)" tone="warning" dot />
              ) : null}
            </div>
            <div className="space-y-2">
              {ings.map((ing, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-2.5">
                  <CraftSelect
                    value={ing.inventory_item_id}
                    onChange={(v) => updateIng(idx, { inventory_item_id: v })}
                    placeholder="Pilih bahan / sub-resep..."
                    className="min-w-56 flex-1"
                    options={ingredientOptions}
                  />
                  <input
                    value={ing.qty_per_base_recipe}
                    onChange={(e) => updateIng(idx, { qty_per_base_recipe: e.target.value })}
                    placeholder="Qty"
                    required
                    className="min-h-10 w-24 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
                  />
                  <CraftSelect
                    value={ing.substitution_group_id ?? ""}
                    onChange={(v) => updateIng(idx, { substitution_group_id: v, substitution_group: "" })}
                    placeholder="Grup substitusi"
                    className="min-w-40"
                    options={[{ value: "", label: "Tanpa grup" }, ...(sgQuery.data?.data ?? []).map((g) => ({ value: g.id, label: g.code }))]}
                  />
                  <label className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium">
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
            </div>
            <ActionButton type="button" variant="secondary" onClick={() => setIngs((p) => [...p, { ...DEFAULT_ING, qty_per_base_recipe: "1" }])}>
              + Tambah Bahan
            </ActionButton>
          </SurfaceCard>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <SurfaceCard className="space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Resep</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Item Output</dt>
                <dd className="text-right font-semibold text-[var(--text)]">{outputItem?.name ?? "-"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Total Baris Bahan</dt>
                <dd className="font-mono font-semibold tabular-nums">{filledIngs.length}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Komponen Kemasan</dt>
                <dd className="font-mono font-semibold tabular-nums">{packCount}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Komponen Sub-Resep</dt>
                <dd className="font-mono font-semibold tabular-nums">{subCount}</dd>
              </div>
              <div className="border-t border-[var(--border)] pt-2">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Estimasi Awal Bahan</dt>
                  <dd className="font-bold text-[var(--text)]"><MoneyText value={String(previewCost.toFixed(0))} /></dd>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Pratinjau cepat. Perhitungan HPP resmi (termasuk ekspansi sub-resep &amp; presisi penuh) dilakukan server di Kalkulator HPP.
                </p>
              </div>
            </dl>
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
            <div className="flex flex-col gap-2 pt-1">
              <ActionButton type="submit" disabled={saveMut.isPending} className="w-full justify-center">
                {saveMut.isPending ? "Menyimpan..." : mode === "edit" ? "Simpan Perubahan" : "Simpan Resep"}
              </ActionButton>
              <Link href="/recipes" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]">
                Batal
              </Link>
            </div>
          </SurfaceCard>
        </aside>
      </form>
    </div>
  );
}
