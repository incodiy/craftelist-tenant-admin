"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CraftInspector, CraftInspectTarget } from "@craftelist/ui";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { ProductSubNav } from "@/components/GroupSubNavs";
import { useCatalogPermissions } from "@/hooks/useCatalogPermissions";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { formatCleanDecimal, formatUnitCostRp } from "@/lib/number-format";
import { createPlanFromRecipe } from "@/lib/product-studio-api";
import {
  createRecipeRevision,
  getRecipe,
  getRecipeHppContext,
  listRecipesPage,
  simulateRecipeHpp,
} from "@/lib/recipes-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { HppAnalysisCards } from "./HppAnalysisCards";
import { HppCostChartCard } from "./HppCostChartCard";
import { HppKpiGrid } from "./HppKpiGrid";
import { HppSidebarControls } from "./HppSidebarControls";
import { RecipePickerModal } from "./RecipePickerModal";
import {
  buildHppSimPayload,
  buildRevisionPayloadFromSim,
  emptyHppOverrides,
  formatCostSourceLabel,
  hasActiveHppOverrides,
  toOverheadSummary,
  toTypedExpandedRows,
  validateHppSimOverrides,
  type HppExpandedRow,
  type HppOverrideFormState,
} from "./hpp-utils";

export function HppSimulatorPanel({
  initialRecipeId,
  initialOutputItemId,
  initialFilter,
}: {
  initialRecipeId?: string;
  initialOutputItemId?: string;
  initialFilter?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const perms = useCatalogPermissions(auth);
  const isOwner = Boolean(
    (activeRole && activeRole.toUpperCase() === "OWNER") ||
      (perms.role && perms.role.toUpperCase() === "OWNER"),
  );

  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const [pickerOpen, setPickerOpen] = useState(initialFilter === "eroded");
  const [recipeId, setRecipeId] = useState(initialRecipeId ?? "");
  const [variantId, setVariantId] = useState("");
  const [overrides, setOverrides] = useState<HppOverrideFormState>(emptyHppOverrides);
  const [lineSubs, setLineSubs] = useState<Record<string, string>>({});
  const [quoteOverrides, setQuoteOverrides] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const resetSimulation = () => {
    setOverrides(emptyHppOverrides());
    setVariantId("");
    setLineSubs({});
    setQuoteOverrides({});
    setFeedback(null);
  };

  const recipesQuery = useQuery({
    queryKey: ["tenant", "recipes", "sim-default", activeTenantId, initialOutputItemId ?? ""],
    queryFn: () =>
      listRecipesPage(auth, {
        page: 1,
        perPage: 20,
        isActive: true,
        outputInventoryItemId: initialOutputItemId || undefined,
      }),
    enabled: Boolean(accessToken && activeTenantId && perms.canViewCosts && !recipeId),
  });

  const selectedId = recipeId || recipesQuery.data?.data[0]?.id || "";
  const detailQuery = useQuery({
    queryKey: ["tenant", "recipes", "detail", activeTenantId, selectedId],
    queryFn: () => getRecipe(auth, selectedId),
    enabled: Boolean(accessToken && activeTenantId && selectedId && perms.canViewCosts),
  });
  const ctxQuery = useQuery({
    queryKey: ["tenant", "recipes", "hpp-ctx", activeTenantId, selectedId],
    queryFn: () => getRecipeHppContext(auth, selectedId, 180),
    enabled: Boolean(accessToken && activeTenantId && selectedId && perms.canViewCosts),
  });

  const activeRecipe = detailQuery.data?.data;
  const ctx = ctxQuery.data?.data;
  const hasOverrides = hasActiveHppOverrides(overrides, lineSubs, quoteOverrides, variantId);

  const inlineError = useMemo(() => {
    if (!activeRecipe) return null;
    return validateHppSimOverrides(overrides, {
      laborLow: activeRecipe.labor_low_pct,
      laborHigh: activeRecipe.labor_high_pct,
      opsLow: activeRecipe.ops_low_pct,
      opsHigh: activeRecipe.ops_high_pct,
      riskPct: activeRecipe.risk_pct,
      profitLow: activeRecipe.profit_low_pct,
      profitHigh: activeRecipe.profit_high_pct,
      bakeLossPct: activeRecipe.bake_loss_pct,
    });
  }, [activeRecipe, overrides]);

  const simPayload = useMemo(
    () => buildHppSimPayload({ overrides, variantId, lineSubs, quoteOverrides }),
    [overrides, variantId, lineSubs, quoteOverrides],
  );
  const [debouncedPayload, setDebouncedPayload] = useState(simPayload);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedPayload(simPayload), 280);
    return () => window.clearTimeout(timer);
  }, [simPayload]);

  const simQuery = useQuery({
    queryKey: ["tenant", "hpp-sim", activeTenantId, selectedId, debouncedPayload],
    queryFn: () => simulateRecipeHpp(auth, selectedId, debouncedPayload),
    enabled: Boolean(accessToken && activeTenantId && selectedId && perms.canViewCosts && !inlineError),
    placeholderData: (prev) => prev,
  });

  const cloneToStudioMut = useMutation({
    mutationFn: (rid: string) => createPlanFromRecipe(auth, rid),
    onSuccess: (res) => router.push(`/catalog/plans/${res.data.id}`),
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal membuka di Product Studio." }),
  });

  const saveRevisionMut = useMutation({
    mutationFn: () => {
      if (!activeRecipe) throw new Error("Pilih resep terlebih dahulu.");
      if (inlineError) throw new Error(inlineError);
      return createRecipeRevision(auth, activeRecipe.id, buildRevisionPayloadFromSim(activeRecipe, overrides));
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
      setRecipeId(res.data.id);
      resetSimulation();
      setFeedback({
        kind: "success",
        text: `Berhasil menyimpan revisi baru: ${res.data.name} v${res.data.version}.`,
      });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan revisi resep." }),
  });

  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(
    `${selectedId}:${simQuery.data?.data.expanded_lines.length ?? 0}:${isFullscreen}`,
  );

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
  if (perms.isError) {
    return (
      <div className="space-y-4">
        <ProductSubNav />
        <ErrorState message="Gagal memeriksa izin RBAC akun Anda." onRetry={perms.refetch} />
      </div>
    );
  }
  if (!perms.canViewCosts) {
    return (
      <div className="space-y-4">
        <ProductSubNav />
        <SurfaceCard className="mx-auto max-w-xl p-6">
          <EmptyState
            title="Akses Kalkulator HPP Dibatasi"
            description="Peran akun Anda belum memiliki izin 'catalog.view_costs'. OWNER dapat mengaktifkannya di Pengaturan Staf & RBAC."
          />
          <Link href="/recipes" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)]">
            ← Kembali ke Resep &amp; BOM
          </Link>
        </SurfaceCard>
      </div>
    );
  }

  const sim = simQuery.data?.data;
  const overheadSummary = toOverheadSummary(overrides, {
    laborLow: activeRecipe?.labor_low_pct ?? "20",
    laborHigh: activeRecipe?.labor_high_pct ?? "30",
    opsLow: activeRecipe?.ops_low_pct ?? "10",
    opsHigh: activeRecipe?.ops_high_pct ?? "20",
    riskPct: activeRecipe?.risk_pct ?? "5",
  });
  const expandedRows = sim ? toTypedExpandedRows(sim.expanded_lines) : [];
  const wrapperCls = isFullscreen ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "";
  const stickyTopCls = isFullscreen ? "lg:top-16" : "lg:top-20";

  const resetBtn = hasOverrides ? (
    <ActionButton type="button" variant="secondary" onClick={resetSimulation} className="min-h-8 px-3 text-xs">
      Reset
    </ActionButton>
  ) : null;

  return (
    <CraftInspector accentColor="var(--primary)" showBadges pulseAnimation>
      <div ref={scrollContainerRef} className={wrapperCls}>
        <div className="space-y-4">
          <CatalogStickyBar
            backHref="/recipes"
            backLabel="Kembali ke Resep & BOM"
            title="Kalkulator HPP Interaktif"
            subtitle="Substitusi M:N per bahan, quote supplier aktif, slider harga, fee kanal & proyeksi BEP."
            badgeLabel={activeRecipe ? `v${activeRecipe.version}` : undefined}
            badgeTone="info"
            canSave={false}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            scrollContainerRef={scrollContainerRef}
            compactActions={resetBtn}
            extraActions={
              <>
                {hasOverrides ? (
                  <ActionButton type="button" variant="secondary" onClick={resetSimulation} className="min-h-10 px-3 text-xs">
                    Reset Simulasi
                  </ActionButton>
                ) : null}
                {activeRecipe && perms.canManageCatalog && hasOverrides ? (
                  <ActionButton
                    type="button"
                    variant="secondary"
                    disabled={saveRevisionMut.isPending || Boolean(inlineError)}
                    onClick={() => saveRevisionMut.mutate()}
                    className="min-h-10 px-3 text-xs"
                  >
                    {saveRevisionMut.isPending ? "Menyimpan..." : "Simpan Revisi Resep"}
                  </ActionButton>
                ) : null}
                {activeRecipe && isOwner ? (
                  <ActionButton
                    type="button"
                    disabled={cloneToStudioMut.isPending}
                    onClick={() => {
                      setFeedback(null);
                      cloneToStudioMut.mutate(activeRecipe.id);
                    }}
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
          {feedback ? (
            <SurfaceCard
              className={`flex flex-wrap items-center justify-between gap-2 p-3 text-xs font-semibold ${
                feedback.kind === "success"
                  ? "border-[var(--success)]/40 bg-[var(--success-bg)]/50 text-[var(--success-fg)]"
                  : "border-[var(--danger)]/40 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)]"
              }`}
            >
              <span>{feedback.text}</span>
              <button type="button" onClick={() => setFeedback(null)} className="underline">Tutup</button>
            </SurfaceCard>
          ) : null}

          <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
            <aside style={asideStyle} className={`lg:sticky ${stickyTopCls} lg:self-start ${asideScrollCls}`}>
              <div ref={asideContentRef}>
                <HppSidebarControls
                  activeRecipe={activeRecipe}
                  ctx={ctx}
                  overrides={overrides}
                  variantId={variantId}
                  lineSubs={lineSubs}
                  quoteOverrides={quoteOverrides}
                  inlineError={inlineError}
                  onOpenPicker={() => setPickerOpen(true)}
                  onChangeOverrides={(patch) => setOverrides((prev) => ({ ...prev, ...patch }))}
                  onChangeVariant={(id) => setVariantId(id)}
                  onChangeLineSub={(sku, replId) => setLineSubs((prev) => ({ ...prev, [sku]: replId }))}
                  onChangeQuoteOverride={(itemId, qid) => setQuoteOverrides((prev) => ({ ...prev, [itemId]: qid }))}
                />
              </div>
            </aside>

            <div ref={leftRef} className="min-w-0 space-y-4">
              {recipesQuery.isError ? <ErrorState message={recipesQuery.error.message} onRetry={() => void recipesQuery.refetch()} /> : null}
              {detailQuery.isError ? <ErrorState message={detailQuery.error.message} onRetry={() => void detailQuery.refetch()} /> : null}
              {ctxQuery.isError ? <ErrorState message={ctxQuery.error.message} onRetry={() => void ctxQuery.refetch()} /> : null}
              {!recipesQuery.isLoading && !recipesQuery.isError && !selectedId ? (
                <SurfaceCard className="p-6">
                  <EmptyState title="Belum ada resep untuk disimulasikan" description="Pilih SKU atau buat resep pertama Anda di halaman Resep & BOM." />
                  <Link href="/recipes/create" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)]">
                    + Buat Resep Pertama
                  </Link>
                </SurfaceCard>
              ) : null}
              {simQuery.isLoading && !sim ? <SkeletonBlock className="h-44 w-full" /> : null}
              {simQuery.isError ? <ErrorState message={simQuery.error.message} onRetry={() => void simQuery.refetch()} /> : null}

              {sim ? (
                <>
                  <HppKpiGrid sim={sim} isFetching={simQuery.isFetching} />
                  <HppCostChartCard sim={sim} overheads={overheadSummary} />
                  <HppAnalysisCards
                    auth={auth}
                    sim={sim}
                    canReadBep={Boolean(ctx?.can_read_bep_defaults && isOwner)}
                    avgOrderQty={overrides.avgOrderQty}
                    onChangeAvgOrderQty={(v) => setOverrides((prev) => ({ ...prev, avgOrderQty: v }))}
                    onApplySellingPrice={(price) => setOverrides((prev) => ({ ...prev, sellOverride: String(Math.round(price)) }))}
                  />

                  <CraftInspectTarget id="kpi-breakdown" label="Rincian Bahan">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-[var(--text)]">Rincian Bahan ({sim.sku_code})</h2>
                        <span className="text-xs text-[var(--text-muted)]">
                          Total Bahan &amp; Kemasan: <MoneyText value={sim.direct_cogs_batch} /> · Berat/unit:{" "}
                          <span className="font-mono tabular-nums">{formatCleanDecimal(sim.net_weight_grams_per_unit, 1)}</span> gr
                        </span>
                      </div>
                      <CraftTable<HppExpandedRow>
                        tableId="hpp-expanded-lines"
                        tier="basic"
                        language="id"
                        data={expandedRows}
                        emptyMessage="Belum ada rincian bahan."
                        columns={[
                          { key: "item_code", label_id: "Kode", label_en: "Code", sortable: true, render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v ?? "")}</span> },
                          {
                            key: "item_name", label_id: "Nama Bahan", label_en: "Item Name", sortable: true,
                            render: (v, row) => (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text)]">{String(v ?? "")}</span>
                                {row.substituted_from ? <StatusBadge label={`Pengganti ${row.substituted_from}`} tone="warning" dot /> : null}
                              </div>
                            ),
                          },
                          {
                            key: "cost_source", label_id: "Sumber", label_en: "Source",
                            render: (v, row) => (
                              <div className="space-y-0.5 text-[11px]">
                                <StatusBadge label={formatCostSourceLabel(String(v ?? ""))} tone={v === "SELECTED_QUOTE" ? "success" : v === "SUBSTITUTION" ? "warning" : "neutral"} />
                                {row.supplier_label ? <p className="text-[10px] text-[var(--text-muted)]">{row.supplier_label}</p> : null}
                              </div>
                            ),
                          },
                          { key: "total_qty", label_id: "Qty", label_en: "Qty", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatCleanDecimal(String(v ?? "0"), 2)}</span> },
                          { key: "weight_grams", label_id: "Berat (g)", label_en: "Weight", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatCleanDecimal(String(v ?? "0"), 1)}</span> },
                          { key: "effective_unit_cost", label_id: "Harga / Unit", label_en: "Unit Cost", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatUnitCostRp(String(v ?? "0"))}</span> },
                          { key: "batch_cost", label_id: "Total Biaya", label_en: "Batch Cost", align: "right", sortable: true, render: (v) => <MoneyText value={String(v ?? "0")} className="font-bold" /> },
                          { key: "share_pct", label_id: "Porsi", label_en: "Share", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">{formatCleanDecimal(String(v ?? "0"), 1)}%</span> },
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

      <RecipePickerModal
        open={pickerOpen}
        auth={auth}
        selectedRecipeId={selectedId}
        initialErodedOnly={initialFilter === "eroded"}
        onClose={() => setPickerOpen(false)}
        onSelect={(rec) => {
          setRecipeId(rec.id);
          resetSimulation();
        }}
      />
    </CraftInspector>
  );
}
