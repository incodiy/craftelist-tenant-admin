"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CraftInspector,
  CraftInspectTarget,
  CraftInspectTrigger,
} from "@craftelist/ui";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  EmptyState,
  ErrorState,
  InfoTooltip,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { ProductSubNav } from "@/components/GroupSubNavs";
import { useCatalogPermissions } from "@/hooks/useCatalogPermissions";
import { createPlanFromRecipe, listSubstitutionGroups } from "@/lib/product-studio-api";
import {
  getRecipe,
  listRecipesPage,
  simulateRecipeHpp,
  type HppSimulatePayload,
} from "@/lib/recipes-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { humanizeGroupLabel } from "../recipes/recipe-utils";
import { HppCostChartCard } from "./HppCostChartCard";
import { HppKpiGrid } from "./HppKpiGrid";

const NUM_INPUT =
  "mt-1 min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 font-mono text-sm tabular-nums";
const OH_INPUT =
  "min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 font-mono text-xs tabular-nums";

export function HppSimulatorPanel({ initialRecipeId }: { initialRecipeId?: string }) {
  const router = useRouter();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const perms = useCatalogPermissions(auth);
  // Fail-closed: OWNER actions only render when activeRole is explicitly OWNER
  const isOwner = Boolean(activeRole && activeRole.toUpperCase() === "OWNER");

  const [isFullscreen, setIsFullscreen] = useState(false);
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

  const hasOverrides = Boolean(
    multOverride.trim() || sellOverride.trim() || laborLow.trim() || laborHigh.trim() ||
    opsLow.trim() || opsHigh.trim() || riskPct.trim() || profitLow.trim() || profitHigh.trim() ||
    Object.values(subs).some(Boolean),
  );

  const resetSimulation = () => {
    setMultOverride(""); setSellOverride(""); setLaborLow(""); setLaborHigh("");
    setOpsLow(""); setOpsHigh(""); setRiskPct(""); setProfitLow(""); setProfitHigh("");
    setSubs({});
  };

  const recipesQuery = useQuery({
    queryKey: ["tenant", "recipes", "sim-list", activeTenantId],
    queryFn: () => listRecipesPage(auth, { page: 1, perPage: 100, isActive: true }),
    enabled: Boolean(accessToken && activeTenantId && perms.canViewCosts),
  });

  const selectedId = recipeId || recipesQuery.data?.data[0]?.id || "";
  const detailQuery = useQuery({
    queryKey: ["tenant", "recipes", "detail", activeTenantId, selectedId],
    queryFn: () => getRecipe(auth, selectedId),
    enabled: Boolean(accessToken && activeTenantId && selectedId && perms.canViewCosts),
  });
  const sgQuery = useQuery({
    queryKey: ["tenant", "substitution-groups", activeTenantId],
    queryFn: () => listSubstitutionGroups(auth),
    enabled: Boolean(accessToken && activeTenantId && perms.canViewCosts),
  });

  const activeRecipe = detailQuery.data?.data ?? recipesQuery.data?.data.find((r) => r.id === selectedId);

  const subGroupEntries = useMemo(() => {
    const groupsByCode = new Map((sgQuery.data?.data ?? []).map((g) => [g.code, g]));
    const groupsById = new Map((sgQuery.data?.data ?? []).map((g) => [g.id, g]));
    const seen = new Map<string, { code: string; name: string; options: Array<{ value: string; label: string }> }>();

    for (const ing of activeRecipe?.ingredients ?? []) {
      const grp =
        (ing.substitution_group_id ? groupsById.get(ing.substitution_group_id) : undefined) ??
        (ing.substitution_group ? groupsByCode.get(ing.substitution_group) : undefined);
      if (!grp || seen.has(grp.code)) continue;
      seen.set(grp.code, {
        code: grp.code,
        name: grp.name || humanizeGroupLabel(grp.code),
        options: [
          { value: "", label: "Default resep" },
          ...(grp.members_preview ?? []).map((m) => ({
            value: m.inventory_item_id,
            label: `${m.name} (${m.quality_tier === "PREMIUM" ? "Premium" : m.quality_tier === "ECONOMY" ? "Ekonomis" : "Standar"}${m.substitution_ratio !== "1" && m.substitution_ratio !== "1.0000" ? ` · rasio ${m.substitution_ratio}×` : ""})`,
          })),
        ],
      });
    }
    return Array.from(seen.values());
  }, [activeRecipe, sgQuery.data]);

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
    const timer = window.setTimeout(() => setDebouncedPayload(simPayload), 280);
    return () => window.clearTimeout(timer);
  }, [simPayload]);

  const simQuery = useQuery({
    queryKey: ["tenant", "hpp-sim", activeTenantId, activeRecipe?.id, debouncedPayload],
    queryFn: () => simulateRecipeHpp(auth, activeRecipe!.id, debouncedPayload),
    enabled: Boolean(accessToken && activeTenantId && activeRecipe?.id && perms.canViewCosts),
    placeholderData: (prev) => prev,
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk menggunakan Kalkulator HPP Interaktif." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  if (perms.isLoading) return <SkeletonBlock className="h-64 w-full" />;
  if (!perms.canViewCosts) {
    return (
      <div className="space-y-4">
        <ProductSubNav />
        <SurfaceCard className="mx-auto max-w-xl p-6">
          <EmptyState
            title="Akses Kalkulator HPP Dibatasi"
            description="Peran akun Anda saat ini belum memiliki izin 'catalog.view_costs'. OWNER dapat mengaktifkannya di Pengaturan Staf & RBAC."
          />
          <Link href="/recipes" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)]">
            ← Kembali ke Resep &amp; BOM
          </Link>
        </SurfaceCard>
      </div>
    );
  }

  const sim = simQuery.data?.data;
  const wrapperCls = isFullscreen
    ? "fixed inset-0 z-40 overflow-y-auto bg-[var(--bg)] p-4 sm:p-6"
    : "";

  return (
    <CraftInspector accentColor="var(--primary)" showBadges pulseAnimation>
      <div ref={scrollContainerRef} className={wrapperCls}>
        <div className="space-y-4">
          <CatalogStickyBar
            backHref="/recipes"
            backLabel="Kembali ke Resep & BOM"
            title="Kalkulator HPP Interaktif"
            subtitle="Perhitungan server-authoritative dengan ekspansi sub-resep 1 level & rasio substitusi M:N."
            badgeLabel={activeRecipe ? `v${activeRecipe.version}` : undefined}
            badgeTone="info"
            canSave={false}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((v) => !v)}
            scrollContainerRef={scrollContainerRef}
            extraActions={
              <>
                {hasOverrides ? (
                  <ActionButton type="button" variant="secondary" onClick={resetSimulation} className="min-h-10 px-3 text-xs">
                    Reset Simulasi
                  </ActionButton>
                ) : null}
                {activeRecipe && isOwner ? (
                  <ActionButton
                    type="button"
                    disabled={cloneToStudioMut.isPending}
                    onClick={() => { setCloneErr(null); cloneToStudioMut.mutate(activeRecipe.id); }}
                    className="min-h-10 px-3 text-xs"
                  >
                    {cloneToStudioMut.isPending ? "Membuka..." : "Buka di Product Studio"}
                  </ActionButton>
                ) : null}
                {activeRecipe && perms.canManageCatalog ? (
                  <Link
                    href={`/recipes/${activeRecipe.id}/edit`}
                    className="inline-flex min-h-10 items-center rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/20"
                  >
                    Edit Resep
                  </Link>
                ) : null}
              </>
            }
          />
          {!isFullscreen ? <ProductSubNav /> : null}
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
                      label: `${r.output_item_sku} — ${r.name} (v${r.version})`,
                    }))}
                  />
                </CraftInspectTrigger>

                <CraftInspectTrigger id="kpi-hpp-unit">
                  <div>
                    <div className="flex items-center gap-1">
                      <label htmlFor="sim-mult" className="text-xs font-semibold text-[var(--text-muted)]">2. Skala Resep (x)</label>
                      <InfoTooltip content="Mengalikan seluruh bahan dengan flag 'Ikut Skala'. Kosongkan untuk memakai default resep." />
                    </div>
                    <FormattedNumberInput
                      id="sim-mult"
                      value={multOverride}
                      allowDecimal
                      onValueChange={setMultOverride}
                      placeholder={`Default: ${activeRecipe?.base_recipe_multiplier ?? "1"}`}
                      className={NUM_INPUT}
                    />
                  </div>
                </CraftInspectTrigger>

                <CraftInspectTrigger id="kpi-net-profit">
                  <div>
                    <div className="flex items-center gap-1">
                      <label htmlFor="sim-sell" className="text-xs font-semibold text-[var(--text-muted)]">3. Simulasi Harga Jual (Rp)</label>
                      <InfoTooltip content="Uji margin untung/rugi terhadap harga jual tertentu tanpa mengubah harga katalog aktif." />
                    </div>
                    <FormattedNumberInput
                      id="sim-sell"
                      value={sellOverride}
                      allowDecimal={false}
                      onValueChange={setSellOverride}
                      placeholder="Kosong = ikut harga varian"
                      className={NUM_INPUT}
                    />
                  </div>
                </CraftInspectTrigger>

                {subGroupEntries.map((grp) => (
                  <CraftInspectTrigger key={grp.code} id="kpi-breakdown">
                    <CraftSelect
                      id={`sub-${grp.code}`}
                      label={`Substitusi: ${grp.name}`}
                      value={subs[grp.code] ?? ""}
                      onChange={(v) => setSubs((prev) => ({ ...prev, [grp.code]: v }))}
                      options={grp.options}
                    />
                  </CraftInspectTrigger>
                ))}
              </div>

              <div className="border-t border-[var(--border)] pt-3">
                <div className="mb-2.5 flex items-center gap-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Override Overhead &amp; Margin (%)
                  </p>
                  <InfoTooltip content="Kosongkan untuk mengikuti nilai yang tersimpan pada resep. Rasio Low wajib ≤ High." />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: "oh-l-lo", label: "Tenaga Rendah (%)", val: laborLow, set: setLaborLow, ph: activeRecipe?.labor_low_pct ?? "20", target: "kpi-take-home" },
                    { id: "oh-l-hi", label: "Tenaga Tinggi (%)", val: laborHigh, set: setLaborHigh, ph: activeRecipe?.labor_high_pct ?? "30", target: "kpi-hpp-unit" },
                    { id: "oh-o-lo", label: "Ops Rendah (%)", val: opsLow, set: setOpsLow, ph: activeRecipe?.ops_low_pct ?? "10", target: "kpi-hpp-unit" },
                    { id: "oh-o-hi", label: "Ops Tinggi (%)", val: opsHigh, set: setOpsHigh, ph: activeRecipe?.ops_high_pct ?? "20", target: "kpi-hpp-unit" },
                    { id: "oh-risk", label: "Risiko (%)", val: riskPct, set: setRiskPct, ph: activeRecipe?.risk_pct ?? "5", target: "kpi-hpp-unit" },
                    { id: "oh-p-lo", label: "Profit Rendah (%)", val: profitLow, set: setProfitLow, ph: activeRecipe?.profit_low_pct ?? "30", target: "kpi-rec-price" },
                  ].map((f) => (
                    <CraftInspectTrigger key={f.id} id={f.target}>
                      <div className="space-y-1">
                        <label htmlFor={f.id} className="block text-[11px] font-semibold text-[var(--text-muted)]">{f.label}</label>
                        <FormattedNumberInput id={f.id} value={f.val} allowDecimal onValueChange={f.set} placeholder={f.ph} className={OH_INPUT} />
                      </div>
                    </CraftInspectTrigger>
                  ))}
                  <CraftInspectTrigger id="kpi-rec-price">
                    <div className="col-span-2 space-y-1">
                      <label htmlFor="oh-p-hi" className="block text-[11px] font-semibold text-[var(--text-muted)]">Profit Tinggi (%)</label>
                      <FormattedNumberInput id="oh-p-hi" value={profitHigh} allowDecimal onValueChange={setProfitHigh} placeholder={activeRecipe?.profit_high_pct ?? "50"} className={OH_INPUT} />
                    </div>
                  </CraftInspectTrigger>
                </div>
              </div>
            </SurfaceCard>

            <div className="min-w-0 space-y-4">
              {recipesQuery.isError ? <ErrorState message={recipesQuery.error.message} onRetry={() => void recipesQuery.refetch()} /> : null}
              {sgQuery.isError ? <ErrorState message={sgQuery.error.message} onRetry={() => void sgQuery.refetch()} /> : null}
              {!recipesQuery.isLoading && !recipesQuery.isError && (recipesQuery.data?.data.length ?? 0) === 0 ? (
                <EmptyState title="Belum ada resep untuk disimulasikan" description="Buat resep di halaman Resep & BOM terlebih dahulu." />
              ) : null}
              {simQuery.isLoading ? <SkeletonBlock className="h-36 w-full" /> : null}
              {simQuery.isError ? <ErrorState message={simQuery.error.message} onRetry={() => void simQuery.refetch()} /> : null}

              {sim ? (
                <>
                  <HppKpiGrid sim={sim} />
                  <HppCostChartCard sim={sim} />

                  <CraftInspectTarget id="kpi-breakdown" label="Rincian Bahan">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-[var(--text)]">Rincian Bahan ({sim.sku_code})</h2>
                        <span className="text-xs text-[var(--text-muted)]">
                          Total Bahan &amp; Kemasan: <MoneyText value={sim.direct_cogs_batch} /> · Berat/unit:{" "}
                          <span className="font-mono tabular-nums">{sim.net_weight_grams_per_unit}</span> gr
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
                            key: "item_code", label_id: "Kode", label_en: "Code", sortable: true,
                            render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v ?? "")}</span>,
                          },
                          {
                            key: "item_name", label_id: "Nama Bahan", label_en: "Item Name", sortable: true,
                            render: (v, row) => (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text)]">{String(v ?? "")}</span>
                                {row.substituted_from ? <StatusBadge label={`Pengganti ${String(row.substituted_from)}`} tone="warning" dot /> : null}
                              </div>
                            ),
                          },
                          {
                            key: "kind", label_id: "Jenis", label_en: "Kind", sortable: true,
                            render: (v) => {
                              const k = String(v ?? "");
                              const lbl = k === "RAW_MATERIAL" ? "Bahan Baku" : k === "PACKAGING" ? "Kemasan" : k === "SUB_RECIPE" ? "Sub-Resep" : k;
                              return <StatusBadge label={lbl} tone={k === "PACKAGING" ? "neutral" : k === "SUB_RECIPE" ? "warning" : "info"} dot />;
                            },
                          },
                          {
                            key: "total_qty", label_id: "Qty", label_en: "Qty", align: "right",
                            render: (v) => <span className="font-mono text-xs tabular-nums">{String(v ?? "0")}</span>,
                          },
                          {
                            key: "effective_unit_cost", label_id: "Harga / Unit", label_en: "Unit Cost", align: "right",
                            render: (v) => <MoneyText value={String(v ?? "0")} />,
                          },
                          {
                            key: "batch_cost", label_id: "Total Biaya", label_en: "Batch Cost", align: "right", sortable: true,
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
      </div>
    </CraftInspector>
  );
}
