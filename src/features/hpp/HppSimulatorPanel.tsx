"use client";

import { useQuery } from "@tanstack/react-query";
import {
  CraftInspector,
  CraftInspectTarget,
  CraftInspectTrigger,
} from "@craftelist/ui";
import {
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  listInventoryItems,
  listRecipes,
  simulateRecipeHpp,
  type HppSimulatePayload,
} from "@/lib/f3-api";
import { useTenantContextStore } from "@/stores/tenant-context";

export function HppSimulatorPanel({ initialRecipeId }: { initialRecipeId?: string }) {
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [recipeId, setRecipeId] = useState(initialRecipeId ?? "");
  const [multOverride, setMultOverride] = useState("");
  const [sellOverride, setSellOverride] = useState("");
  const [laborLow, setLaborLow] = useState("");
  const [laborHigh, setLaborHigh] = useState("");
  const [opsLow, setOpsLow] = useState("");
  const [opsHigh, setOpsHigh] = useState("");
  const [riskPct, setRiskPct] = useState("");
  const [profitLow, setProfitLow] = useState("");
  const [profitHigh, setProfitHigh] = useState("");
  const [subs, setSubs] = useState<Record<string, string>>({});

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

  const activeRecipe = useMemo(() => {
    const list = recipesQuery.data?.data ?? [];
    if (recipeId) return list.find((r) => r.id === recipeId) ?? list[0];
    return list[0];
  }, [recipesQuery.data, recipeId]);

  const subGroups = useMemo(() => {
    const set = new Set<string>();
    for (const ing of activeRecipe?.ingredients ?? []) {
      if (ing.substitution_group) set.add(ing.substitution_group);
    }
    return Array.from(set);
  }, [activeRecipe]);

  const simPayload: HppSimulatePayload = useMemo(() => {
    const activeSubs: Record<string, string> = {};
    for (const [k, v] of Object.entries(subs)) {
      if (v) activeSubs[k] = v;
    }
    return {
      recipe_multiplier: multOverride.trim() || undefined,
      custom_selling_price: sellOverride.trim() || undefined,
      labor_low_pct: laborLow.trim() || undefined,
      labor_high_pct: laborHigh.trim() || undefined,
      ops_low_pct: opsLow.trim() || undefined,
      ops_high_pct: opsHigh.trim() || undefined,
      risk_pct: riskPct.trim() || undefined,
      profit_low_pct: profitLow.trim() || undefined,
      profit_high_pct: profitHigh.trim() || undefined,
      substitutions: activeSubs,
    };
  }, [multOverride, sellOverride, laborLow, laborHigh, opsLow, opsHigh, riskPct, profitLow, profitHigh, subs]);

  const simQuery = useQuery({
    queryKey: ["tenant", "hpp-sim", activeTenantId, activeRecipe?.id, simPayload],
    queryFn: () => simulateRecipeHpp(auth, activeRecipe!.id, simPayload),
    enabled: Boolean(accessToken && activeTenantId && activeRecipe?.id),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan <Link href="/login" className="font-semibold text-[var(--primary)] underline">masuk terlebih dahulu</Link> untuk menggunakan Kalkulator HPP Interaktif.
        </p>
      </SurfaceCard>
    );
  }

  const allItems = itemsQuery.data?.data ?? [];
  const sim = simQuery.data?.data;

  return (
    <CraftInspector accentColor="#b45309" showBadges pulseAnimation>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold">Kalkulator HPP Interaktif 1-Layar</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Seluruh kalkulasi dihitung server-authoritative via <code>craftelist-core</code> (paritas BROCIT_SYSTEM v2.1). Arahkan kursor pada input untuk menyorot metrik terdampak.
          </p>
        </div>

        <SurfaceCard>
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-4">
            <CraftInspectTrigger id="kpi-hpp-unit">
              <div>
                <label htmlFor="sim-recipe" className="text-xs font-semibold text-[var(--text-muted)]">1. Pilih Resep / SKU</label>
                <select
                  id="sim-recipe"
                  value={activeRecipe?.id ?? ""}
                  onChange={(e) => { setRecipeId(e.target.value); setSubs({}); }}
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm"
                >
                  {(recipesQuery.data?.data ?? []).map((r) => (
                    <option key={r.id} value={r.id}>{r.name} (v{r.version})</option>
                  ))}
                </select>
              </div>
            </CraftInspectTrigger>

            <CraftInspectTrigger id="kpi-hpp-unit">
              <div>
                <label htmlFor="sim-mult" className="text-xs font-semibold text-[var(--text-muted)]">2. Multiplier Resep (x)</label>
                <input id="sim-mult" value={multOverride} onChange={(e) => setMultOverride(e.target.value)} placeholder={`Default: ${activeRecipe?.base_recipe_multiplier ?? "1"}`} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
              </div>
            </CraftInspectTrigger>

            <CraftInspectTrigger id="kpi-net-profit">
              <div>
                <label htmlFor="sim-sell" className="text-xs font-semibold text-[var(--text-muted)]">3. Simulasi Harga Jual Custom</label>
                <input id="sim-sell" value={sellOverride} onChange={(e) => setSellOverride(e.target.value)} placeholder="Kosong = ikut harga varian" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
              </div>
            </CraftInspectTrigger>

            {subGroups.map((grp) => (
              <CraftInspectTrigger key={grp} id="kpi-breakdown">
                <div>
                  <label htmlFor={`sub-${grp}`} className="text-xs font-semibold text-[var(--text-muted)]">Substitusi: {grp}</label>
                  <select
                    id={`sub-${grp}`}
                    value={subs[grp] ?? ""}
                    onChange={(e) => setSubs((prev) => ({ ...prev, [grp]: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm"
                  >
                    <option value="">Default resep</option>
                    {allItems.filter((it) => it.substitution_group === grp).map((it) => (
                      <option key={it.id} value={it.id}>{it.sku_code} — {it.name}</option>
                    ))}
                  </select>
                </div>
              </CraftInspectTrigger>
            ))}
          </div>

          <div className="mt-4 grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-4 lg:grid-cols-7">
            <CraftInspectTrigger id="kpi-take-home">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-muted)]">Tenaga Low (%)</label>
                <input value={laborLow} onChange={(e) => setLaborLow(e.target.value)} placeholder={activeRecipe?.labor_low_pct ?? "20"} className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs" />
              </div>
            </CraftInspectTrigger>
            <CraftInspectTrigger id="kpi-hpp-unit">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-muted)]">Tenaga High (%)</label>
                <input value={laborHigh} onChange={(e) => setLaborHigh(e.target.value)} placeholder={activeRecipe?.labor_high_pct ?? "30"} className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs" />
              </div>
            </CraftInspectTrigger>
            <CraftInspectTrigger id="kpi-hpp-unit">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-muted)]">Ops Low (%)</label>
                <input value={opsLow} onChange={(e) => setOpsLow(e.target.value)} placeholder={activeRecipe?.ops_low_pct ?? "10"} className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs" />
              </div>
            </CraftInspectTrigger>
            <CraftInspectTrigger id="kpi-hpp-unit">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-muted)]">Ops High (%)</label>
                <input value={opsHigh} onChange={(e) => setOpsHigh(e.target.value)} placeholder={activeRecipe?.ops_high_pct ?? "20"} className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs" />
              </div>
            </CraftInspectTrigger>
            <CraftInspectTrigger id="kpi-hpp-unit">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-muted)]">Risiko (%)</label>
                <input value={riskPct} onChange={(e) => setRiskPct(e.target.value)} placeholder={activeRecipe?.risk_pct ?? "5"} className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs" />
              </div>
            </CraftInspectTrigger>
            <CraftInspectTrigger id="kpi-rec-price">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-muted)]">Profit Low (%)</label>
                <input value={profitLow} onChange={(e) => setProfitLow(e.target.value)} placeholder={activeRecipe?.profit_low_pct ?? "30"} className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs" />
              </div>
            </CraftInspectTrigger>
            <CraftInspectTrigger id="kpi-rec-price">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-muted)]">Profit High (%)</label>
                <input value={profitHigh} onChange={(e) => setProfitHigh(e.target.value)} placeholder={activeRecipe?.profit_high_pct ?? "50"} className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs" />
              </div>
            </CraftInspectTrigger>
          </div>
        </SurfaceCard>

        {!recipesQuery.isLoading && (recipesQuery.data?.data.length ?? 0) === 0 ? (
          <EmptyState title="Belum ada resep untuk disimulasikan" description="Buat resep di halaman Resep & BOM atau Wizard Produk + Resep terlebih dahulu." />
        ) : null}
        {simQuery.isLoading ? <SkeletonBlock className="h-36 w-full" /> : null}
        {simQuery.isError ? <ErrorState message={simQuery.error.message} onRetry={() => void simQuery.refetch()} /> : null}

        {sim ? (
          <>
            {sim.negative_margin_warning ? (
              <SurfaceCard>
                <div className="flex items-center justify-between gap-2 text-sm font-semibold text-red-700">
                  <span>MARGIN EROSI TERDETEKSI: Harga jual aktif berada di bawah HPP Murni / Unit!</span>
                  <StatusBadge label="RUGI" tone="danger" />
                </div>
              </SurfaceCard>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <CraftInspectTarget id="kpi-hpp-unit" label="HPP Murni">
                <SurfaceCard>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">HPP Murni / Unit (BEP Low)</p>
                  <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.hpp_murni_unit_low_rounded} /></p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">High: <MoneyText value={sim.hpp_murni_unit_high_rounded} /> · Yield: {sim.effective_yield_qty}</p>
                </SurfaceCard>
              </CraftInspectTarget>

              <CraftInspectTarget id="kpi-net-profit" label="Net Profit">
                <SurfaceCard>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">Net Profit / Unit (Low)</p>
                  <p className={`mt-1 text-2xl font-bold ${sim.negative_margin_warning ? "text-red-600" : "text-emerald-700"}`}>
                    <MoneyText value={sim.net_profit_unit_low_rounded} />
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Margin: {(Number(sim.net_margin_pct_low) * 100).toFixed(1)}% · Jual: <MoneyText value={sim.active_selling_price_low} /></p>
                </SurfaceCard>
              </CraftInspectTarget>

              <CraftInspectTarget id="kpi-take-home" label="Take-Home">
                <SurfaceCard>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">Take-Home Batch (+Tenaga)</p>
                  <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.take_home_pay_batch_low} /></p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Per unit: <MoneyText value={sim.take_home_unit_low_rounded} /></p>
                </SurfaceCard>
              </CraftInspectTarget>

              <CraftInspectTarget id="kpi-rec-price" label="Harga Saran">
                <SurfaceCard>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">Harga Saran (Margin 36%)</p>
                  <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.benchmark_price_unit} /></p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Rec Low: <MoneyText value={sim.recommended_price_low} /></p>
                </SurfaceCard>
              </CraftInspectTarget>
            </div>

            <CraftInspectTarget id="kpi-breakdown" label="Rincian Bahan">
              <SurfaceCard>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">Rincian Bahan Ter-Ekspansi ({sim.sku_code})</h2>
                  <span className="text-xs text-[var(--text-muted)]">
                    Total Bahan & Kemasan: <MoneyText value={sim.direct_cogs_batch} /> · Berat/unit: {sim.net_weight_grams_per_unit} gr
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {sim.expanded_lines.map((line) => (
                    <div key={`${line.item_code}-${line.kind}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{line.item_code}</span>
                        <span>{line.item_name}</span>
                        <StatusBadge label={line.kind} tone={line.kind === "PACKAGING" ? "neutral" : "info"} />
                        {line.substituted_from ? <StatusBadge label={`Substitusi dari ${line.substituted_from}`} tone="warning" /> : null}
                      </div>
                      <div className="flex items-center gap-4">
                        <span>Qty: {line.total_qty}</span>
                        <span>@ <MoneyText value={line.effective_unit_cost} /></span>
                        <span className="font-semibold"><MoneyText value={line.batch_cost} /></span>
                      </div>
                    </div>
                  ))}
                </div>
              </SurfaceCard>
            </CraftInspectTarget>
          </>
        ) : null}
      </div>
    </CraftInspector>
  );
}
