"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  CraftInspector,
  CraftInspectTarget,
  CraftInspectTrigger,
} from "@craftelist/ui";
import { CraftTable } from "@craftelist/ui/table";
import {
  CraftSelect,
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
import { ProductSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import { createPlanFromRecipe } from "@/lib/product-studio-api";
import { useTenantContextStore } from "@/stores/tenant-context";

function formatDecimalPct(raw: string): string {
  const s = raw.trim();
  if (!s) return "0.0%";
  const neg = s.startsWith("-");
  const clean = neg ? s.slice(1) : s;
  const [intPart = "0", fracPart = ""] = clean.split(".");
  const padded = `${fracPart}000`.slice(0, 3);
  const whole = `${intPart}${padded.slice(0, 2)}`.replace(/^0+(?=\d)/, "") || "0";
  return `${neg ? "-" : ""}${whole}.${padded.slice(2, 3)}%`;
}

function humanizeGroupLabel(raw: string): string {
  return raw
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function isZeroDecimalString(raw: string): boolean {
  const clean = raw.trim().replace(/^-/, "");
  return !clean || clean.replace(/[0.]/g, "") === "";
}

const NUM_INPUT =
  "mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 font-mono text-sm tabular-nums";
const OH_INPUT =
  "min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 font-mono text-xs tabular-nums";

export function HppSimulatorPanel({ initialRecipeId }: { initialRecipeId?: string }) {
  const router = useRouter();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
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
  const [cloneErr, setCloneErr] = useState<string | null>(null);
  const cloneToStudioMut = useMutation({
    mutationFn: (rid: string) => createPlanFromRecipe(auth, rid),
    onSuccess: (res) => router.push(`/catalog/plans/${res.data.id}`),
    onError: (err) => setCloneErr(err instanceof Error ? err.message : "Gagal membuka di Product Studio."),
  });
  const isOwner = !activeRole || activeRole.toUpperCase() === "OWNER";

  const hasOverrides = Boolean(
    multOverride.trim() ||
      sellOverride.trim() ||
      laborLow.trim() ||
      laborHigh.trim() ||
      opsLow.trim() ||
      opsHigh.trim() ||
      riskPct.trim() ||
      profitLow.trim() ||
      profitHigh.trim() ||
      Object.values(subs).some(Boolean),
  );

  const resetSimulation = () => {
    setMultOverride("");
    setSellOverride("");
    setLaborLow("");
    setLaborHigh("");
    setOpsLow("");
    setOpsHigh("");
    setRiskPct("");
    setProfitLow("");
    setProfitHigh("");
    setSubs({});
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

  const [debouncedPayload, setDebouncedPayload] = useState<HppSimulatePayload>(simPayload);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedPayload(simPayload), 300);
    return () => window.clearTimeout(timer);
  }, [simPayload]);

  const simQuery = useQuery({
    queryKey: ["tenant", "hpp-sim", activeTenantId, activeRecipe?.id, debouncedPayload],
    queryFn: () => simulateRecipeHpp(auth, activeRecipe!.id, debouncedPayload),
    enabled: Boolean(accessToken && activeTenantId && activeRecipe?.id),
    placeholderData: (prev) => prev,
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk menggunakan Kalkulator HPP Interaktif."
        />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const allItems = itemsQuery.data?.data ?? [];
  const sim = simQuery.data?.data;

  return (
    <CraftInspector accentColor="var(--primary)" showBadges pulseAnimation>
      <div className="space-y-5">
        <PageHeader
          title="Kalkulator HPP Interaktif 1-Layar"
          subtitle="Seluruh kalkulasi dihitung otomatis secara presisi oleh server. Arahkan kursor pada input untuk menyorot metrik terdampak."
          scopeBadge={<TenantScopeBadge />}
          actions={
            <>
              {hasOverrides ? (
                <button
                  type="button"
                  onClick={resetSimulation}
                  className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
                >
                  Reset Simulasi
                </button>
              ) : null}
              {activeRecipe ? (
                <>
                  {isOwner ? (
                    <button
                      type="button"
                      disabled={cloneToStudioMut.isPending}
                      onClick={() => { setCloneErr(null); cloneToStudioMut.mutate(activeRecipe.id); }}
                      className="inline-flex min-h-9 cursor-pointer items-center rounded-xl bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-95 disabled:opacity-60"
                    >
                      {cloneToStudioMut.isPending ? "Membuka..." : "Buka di Product Studio"}
                    </button>
                  ) : null}
                  <Link
                    href={`/recipes/${activeRecipe.id}/edit`}
                    className="inline-flex min-h-9 items-center rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-3 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)]/20"
                  >
                    Edit Resep
                  </Link>
                </>
              ) : null}
            </>
          }
        />
        <ProductSubNav />
        {cloneErr ? <ErrorState message={cloneErr} onRetry={() => activeRecipe && cloneToStudioMut.mutate(activeRecipe.id)} /> : null}

        <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
          <SurfaceCard className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <h2 className="text-sm font-bold text-[var(--text)]">Parameter Simulasi</h2>
            <div className="space-y-3">
              <CraftInspectTrigger id="kpi-hpp-unit">
                <CraftSelect
                  id="sim-recipe"
                  label="1. Pilih Resep / SKU"
                  value={activeRecipe?.id ?? ""}
                  onChange={(v) => { setRecipeId(v); setSubs({}); }}
                  options={(recipesQuery.data?.data ?? []).map((r) => ({
                    value: r.id,
                    label: `${r.name} (v${r.version})`,
                  }))}
                />
              </CraftInspectTrigger>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <CraftInspectTrigger id="kpi-hpp-unit">
                  <div>
                    <label htmlFor="sim-mult" className="text-xs font-semibold text-[var(--text-muted)]">2. Skala Resep (x)</label>
                    <input id="sim-mult" value={multOverride} onChange={(e) => setMultOverride(e.target.value)} placeholder={`Default: ${activeRecipe?.base_recipe_multiplier ?? "1"}`} className={NUM_INPUT} />
                  </div>
                </CraftInspectTrigger>

                <CraftInspectTrigger id="kpi-net-profit">
                  <div>
                    <label htmlFor="sim-sell" className="text-xs font-semibold text-[var(--text-muted)]">3. Simulasi Harga Jual (Rp)</label>
                    <input id="sim-sell" value={sellOverride} onChange={(e) => setSellOverride(e.target.value)} placeholder="Kosong = ikut harga varian" className={NUM_INPUT} />
                  </div>
                </CraftInspectTrigger>
              </div>

              {subGroups.map((grp) => (
                <CraftInspectTrigger key={grp} id="kpi-breakdown">
                  <CraftSelect
                    id={`sub-${grp}`}
                    label={`Substitusi: ${humanizeGroupLabel(grp)}`}
                    value={subs[grp] ?? ""}
                    onChange={(v) => setSubs((prev) => ({ ...prev, [grp]: v }))}
                    options={[
                      { value: "", label: "Default resep" },
                      ...allItems
                        .filter((it) => it.substitution_group === grp)
                        .map((it) => ({ value: it.id, label: `${it.sku_code} — ${it.name}` })),
                    ]}
                  />
                </CraftInspectTrigger>
              ))}
            </div>

            <div className="border-t border-[var(--border)] pt-3">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Override Overhead &amp; Margin (%)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <CraftInspectTrigger id="kpi-take-home">
                  <div className="space-y-1">
                    <label htmlFor="oh-labor-low" className="block text-[11px] font-semibold text-[var(--text-muted)]">Tenaga Rendah (%)</label>
                    <input id="oh-labor-low" value={laborLow} onChange={(e) => setLaborLow(e.target.value)} placeholder={activeRecipe?.labor_low_pct ?? "20"} className={OH_INPUT} />
                  </div>
                </CraftInspectTrigger>
                <CraftInspectTrigger id="kpi-hpp-unit">
                  <div className="space-y-1">
                    <label htmlFor="oh-labor-high" className="block text-[11px] font-semibold text-[var(--text-muted)]">Tenaga Tinggi (%)</label>
                    <input id="oh-labor-high" value={laborHigh} onChange={(e) => setLaborHigh(e.target.value)} placeholder={activeRecipe?.labor_high_pct ?? "30"} className={OH_INPUT} />
                  </div>
                </CraftInspectTrigger>
                <CraftInspectTrigger id="kpi-hpp-unit">
                  <div className="space-y-1">
                    <label htmlFor="oh-ops-low" className="block text-[11px] font-semibold text-[var(--text-muted)]">Ops Rendah (%)</label>
                    <input id="oh-ops-low" value={opsLow} onChange={(e) => setOpsLow(e.target.value)} placeholder={activeRecipe?.ops_low_pct ?? "10"} className={OH_INPUT} />
                  </div>
                </CraftInspectTrigger>
                <CraftInspectTrigger id="kpi-hpp-unit">
                  <div className="space-y-1">
                    <label htmlFor="oh-ops-high" className="block text-[11px] font-semibold text-[var(--text-muted)]">Ops Tinggi (%)</label>
                    <input id="oh-ops-high" value={opsHigh} onChange={(e) => setOpsHigh(e.target.value)} placeholder={activeRecipe?.ops_high_pct ?? "20"} className={OH_INPUT} />
                  </div>
                </CraftInspectTrigger>
                <CraftInspectTrigger id="kpi-hpp-unit">
                  <div className="space-y-1">
                    <label htmlFor="oh-risk" className="block text-[11px] font-semibold text-[var(--text-muted)]">Risiko (%)</label>
                    <input id="oh-risk" value={riskPct} onChange={(e) => setRiskPct(e.target.value)} placeholder={activeRecipe?.risk_pct ?? "5"} className={OH_INPUT} />
                  </div>
                </CraftInspectTrigger>
                <CraftInspectTrigger id="kpi-rec-price">
                  <div className="space-y-1">
                    <label htmlFor="oh-profit-low" className="block text-[11px] font-semibold text-[var(--text-muted)]">Profit Rendah (%)</label>
                    <input id="oh-profit-low" value={profitLow} onChange={(e) => setProfitLow(e.target.value)} placeholder={activeRecipe?.profit_low_pct ?? "30"} className={OH_INPUT} />
                  </div>
                </CraftInspectTrigger>
                <CraftInspectTrigger id="kpi-rec-price">
                  <div className="col-span-2 space-y-1">
                    <label htmlFor="oh-profit-high" className="block text-[11px] font-semibold text-[var(--text-muted)]">Profit Tinggi (%)</label>
                    <input id="oh-profit-high" value={profitHigh} onChange={(e) => setProfitHigh(e.target.value)} placeholder={activeRecipe?.profit_high_pct ?? "50"} className={OH_INPUT} />
                  </div>
                </CraftInspectTrigger>
              </div>
            </div>
          </SurfaceCard>

          <div className="min-w-0 space-y-4">
            {recipesQuery.isError ? <ErrorState message={recipesQuery.error.message} onRetry={() => void recipesQuery.refetch()} /> : null}
            {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}
            {!recipesQuery.isLoading && !recipesQuery.isError && (recipesQuery.data?.data.length ?? 0) === 0 ? (
              <EmptyState title="Belum ada resep untuk disimulasikan" description="Buat resep di halaman Resep & BOM atau Wizard Produk + Resep terlebih dahulu." />
            ) : null}
            {simQuery.isLoading ? <SkeletonBlock className="h-36 w-full" /> : null}
            {simQuery.isError ? <ErrorState message={simQuery.error.message} onRetry={() => void simQuery.refetch()} /> : null}

            {sim ? (
              <>
                {isZeroDecimalString(sim.active_selling_price_low) ? (
                  <SurfaceCard className="border-[var(--info)]/35 bg-[var(--info-bg)]/45">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--info-fg)]">
                      <span>Belum ada harga jual varian untuk resep ini (biasanya untuk bahan setengah jadi / sub-resep). Isi Simulasi Harga Jual di kiri untuk menguji margin.</span>
                      <StatusBadge label="Belum Ada Harga" tone="info" />
                    </div>
                  </SurfaceCard>
                ) : sim.negative_margin_warning ? (
                  <SurfaceCard className="border-[var(--danger)]/40 bg-[var(--danger-bg)]/50">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[var(--danger-fg)]">
                      <span>MARGIN EROSI TERDETEKSI: Harga jual aktif berada di bawah HPP Murni / Unit!</span>
                      <StatusBadge label="Rugi" tone="danger" dot />
                    </div>
                  </SurfaceCard>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
              <CraftInspectTarget id="kpi-hpp-unit" label="HPP Murni">
                <SurfaceCard>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">HPP Murni / Unit (BEP Rendah)</p>
                  <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.hpp_murni_unit_low_rounded} /></p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Tinggi: <MoneyText value={sim.hpp_murni_unit_high_rounded} /> · Hasil: <span className="font-mono tabular-nums">{sim.effective_yield_qty}</span></p>
                </SurfaceCard>
              </CraftInspectTarget>

              <CraftInspectTarget id="kpi-net-profit" label="Laba Bersih">
                <SurfaceCard>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">Laba Bersih / Unit (Rendah)</p>
                  <p className={`mt-1 text-2xl font-bold ${isZeroDecimalString(sim.active_selling_price_low) ? "text-[var(--text)]" : sim.negative_margin_warning ? "text-[var(--danger-fg)]" : "text-[var(--success-fg)]"}`}>
                    <MoneyText value={sim.net_profit_unit_low_rounded} />
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Margin: <span className="font-mono tabular-nums">{formatDecimalPct(sim.net_margin_pct_low)}</span> · Jual: <MoneyText value={sim.active_selling_price_low} />{sim.net_profit_unit_high ? <> · Laba High: <MoneyText value={sim.net_profit_unit_high} /></> : null}</p>
                </SurfaceCard>
              </CraftInspectTarget>

              <CraftInspectTarget id="kpi-take-home" label="Laba + Upah">
                <SurfaceCard>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">Laba + Upah Batch</p>
                  <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.take_home_pay_batch_low} /></p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Per unit: <MoneyText value={sim.take_home_unit_low_rounded} /></p>
                </SurfaceCard>
              </CraftInspectTarget>

              <CraftInspectTarget id="kpi-rec-price" label="Harga Saran">
                <SurfaceCard>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">Harga Saran (Margin {sim.benchmark_margin_pct ?? "36"}%)</p>
                  <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.benchmark_price_unit} /></p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Saran Rendah: <MoneyText value={sim.recommended_price_low} /></p>
                </SurfaceCard>
              </CraftInspectTarget>
            </div>

            <CraftInspectTarget id="kpi-breakdown" label="Rincian Bahan">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--text)]">Rincian Bahan ({sim.sku_code})</h2>
                  <span className="text-xs text-[var(--text-muted)]">
                    Total Bahan &amp; Kemasan: <MoneyText value={sim.direct_cogs_batch} /> · Berat/unit: <span className="font-mono tabular-nums">{sim.net_weight_grams_per_unit}</span> gr
                  </span>
                </div>
                <CraftTable<Record<string, unknown>>
                  tableId="hpp-expanded-lines"
                  tier="basic"
                  language="id"
                  data={sim.expanded_lines as unknown as Array<Record<string, unknown>>}
                  emptyMessage="Belum ada rincian bahan."
                  columns={[
                    {
                      key: "item_code",
                      label_id: "Kode",
                      label_en: "Code",
                      sortable: true,
                      render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v ?? "")}</span>,
                    },
                    {
                      key: "item_name",
                      label_id: "Nama Bahan",
                      label_en: "Item Name",
                      sortable: true,
                      render: (v, row) => (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-[var(--text)]">{String(v ?? "")}</span>
                          {row.substituted_from ? (
                            <StatusBadge label={`Menggantikan ${String(row.substituted_from)}`} tone="warning" dot />
                          ) : null}
                        </div>
                      ),
                    },
                    {
                      key: "kind",
                      label_id: "Jenis",
                      label_en: "Kind",
                      sortable: true,
                      render: (v) => {
                        const key = String(v ?? "");
                        const label =
                          key === "RAW_MATERIAL"
                            ? "Bahan Baku"
                            : key === "PACKAGING"
                              ? "Kemasan"
                              : key === "SUB_RECIPE"
                                ? "Sub-Resep"
                                : key;
                        return (
                          <StatusBadge
                            label={label}
                            tone={key === "PACKAGING" ? "neutral" : key === "SUB_RECIPE" ? "warning" : "info"}
                            dot
                          />
                        );
                      },
                    },
                    {
                      key: "total_qty",
                      label_id: "Qty",
                      label_en: "Qty",
                      align: "right",
                      render: (v) => <span className="font-mono text-xs tabular-nums">{String(v ?? "0")}</span>,
                    },
                    {
                      key: "effective_unit_cost",
                      label_id: "Harga / Unit",
                      label_en: "Unit Cost",
                      align: "right",
                      render: (v) => <MoneyText value={String(v ?? "0")} />,
                    },
                    {
                      key: "batch_cost",
                      label_id: "Total Biaya",
                      label_en: "Batch Cost",
                      align: "right",
                      sortable: true,
                      render: (v) => <MoneyText value={String(v ?? "0")} className="font-bold" />,
                    },
                  ]}
                />
              </div>
            </CraftInspectTarget>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </CraftInspector>
  );
}
