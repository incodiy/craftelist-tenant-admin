"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftSlidingTabs,
  EmptyState,
  ErrorState,
  InfoTooltip,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { InventoryItemPickerModal } from "@/components/InventoryItemPickerModal";
import { useCatalogPermissions } from "@/hooks/useCatalogPermissions";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { listPosCategories } from "@/lib/pos-api";
import { getInventoryItem, type InventoryItemDto } from "@/lib/f3-api";
import { listSubstitutionGroups } from "@/lib/product-studio-api";
import {
  createRecipe,
  createRecipeRevision,
  getRecipe,
  updateRecipe,
  type RecipeDto,
} from "@/lib/recipes-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { RecipeHistoryTab } from "./RecipeHistoryTab";
import { RecipeIngredientsSection } from "./RecipeIngredientsSection";
import { RecipeSidebar } from "./RecipeSidebar";
import {
  buildRecipePayload,
  RECIPE_OUTPUT_TYPE_OPTIONS,
  validateRecipeOverheads,
  type RecipeIngredientRowState,
} from "./recipe-utils";

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums";

function recipeToRowState(recipe: RecipeDto): RecipeIngredientRowState[] {
  return recipe.ingredients.map((i, idx) => ({
    clientKey: `${i.inventory_item_id}-${idx}`,
    inventory_item_id: i.inventory_item_id,
    sku_code: i.sku_code,
    item_name: i.item_name,
    item_type: i.item_type,
    unit_code: i.unit_code,
    reference_unit_cost: i.reference_unit_cost ?? null,
    cost_visible: i.cost_visible,
    qty_per_base_recipe: String(i.qty_per_base_recipe ?? "0"),
    scales_with_yield: Boolean(i.scales_with_yield),
    is_packaging: Boolean(i.is_packaging),
    substitution_group: i.substitution_group ?? null,
    substitution_group_id: i.substitution_group_id ?? null,
  }));
}

export function RecipeFormPage({
  mode,
  recipeId,
}: {
  mode: "create" | "edit";
  recipeId?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const duplicateId = mode === "create" ? searchParams.get("duplicate") : null;
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const perms = useCatalogPermissions(auth);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const [activeTab, setActiveTab] = useState<"editor" | "history">("editor");
  const [outputPickerOpen, setOutputPickerOpen] = useState(false);

  const [name, setName] = useState("");
  const [outputItem, setOutputItem] = useState<InventoryItemDto | null>(null);
  const [mult, setMult] = useState("1");
  const [yieldQty, setYieldQty] = useState("1");
  const [estPrepMinutes, setEstPrepMinutes] = useState("60");
  const [bakeLossPct, setBakeLossPct] = useState("0");
  const [laborLow, setLaborLow] = useState("20");
  const [laborHigh, setLaborHigh] = useState("30");
  const [opsLow, setOpsLow] = useState("10");
  const [opsHigh, setOpsHigh] = useState("20");
  const [riskPct, setRiskPct] = useState("5");
  const [profitLow, setProfitLow] = useState("30");
  const [profitHigh, setProfitHigh] = useState("50");
  const [changeNote, setChangeNote] = useState("");
  const [rows, setRows] = useState<RecipeIngredientRowState[]>([]);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useUnsavedChangesGuard(isDirty);

  const sourceId = mode === "edit" ? recipeId : duplicateId;
  const recipeQuery = useQuery({
    queryKey: ["tenant", "recipes", "detail", activeTenantId, sourceId],
    queryFn: () => getRecipe(auth, sourceId ?? ""),
    enabled: Boolean(sourceId && accessToken && activeTenantId),
  });
  const catsQuery = useQuery({
    queryKey: ["tenant", "masters", "categories", activeTenantId],
    queryFn: () => listPosCategories(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const sgQuery = useQuery({
    queryKey: ["tenant", "substitution-groups", activeTenantId],
    queryFn: () => listSubstitutionGroups(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const hydratedOutputQuery = useQuery({
    queryKey: ["tenant", "inventory-items", "detail", activeTenantId, recipeQuery.data?.data.output_inventory_item_id],
    queryFn: () => getInventoryItem(auth, recipeQuery.data!.data.output_inventory_item_id),
    enabled: Boolean(recipeQuery.data?.data.output_inventory_item_id && accessToken && activeTenantId),
  });

  useEffect(() => {
    const r = recipeQuery.data?.data;
    if (!r || hydratedKey === r.id) return;
    setName(mode === "create" ? `${r.name} (Duplikat)` : r.name);
    setMult(String(r.base_recipe_multiplier ?? "1"));
    setYieldQty(String(r.expected_yield_qty ?? "1"));
    setEstPrepMinutes(String(r.estimated_prep_minutes ?? 0));
    setBakeLossPct(String(r.bake_loss_pct ?? "0"));
    setLaborLow(String(r.labor_low_pct ?? "20"));
    setLaborHigh(String(r.labor_high_pct ?? "30"));
    setOpsLow(String(r.ops_low_pct ?? "10"));
    setOpsHigh(String(r.ops_high_pct ?? "20"));
    setRiskPct(String(r.risk_pct ?? "5"));
    setProfitLow(String(r.profit_low_pct ?? "30"));
    setProfitHigh(String(r.profit_high_pct ?? "50"));
    setChangeNote(mode === "edit" ? "" : `Disalin dari ${r.name} v${r.version}`);
    setRows(recipeToRowState(r));
    setHydratedKey(r.id);
    setIsDirty(mode === "create" && Boolean(duplicateId));
  }, [recipeQuery.data, hydratedKey, mode, duplicateId]);

  useEffect(() => {
    if (hydratedOutputQuery.data?.data && !outputItem) {
      setOutputItem(hydratedOutputQuery.data.data);
    }
  }, [hydratedOutputQuery.data, outputItem]);

  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(
    `${activeTab}:${rows.length}:${isFullscreen}`,
  );

  const overheadState = useMemo(
    () => ({ laborLow, laborHigh, opsLow, opsHigh, riskPct, profitLow, profitHigh, bakeLossPct }),
    [laborLow, laborHigh, opsLow, opsHigh, riskPct, profitLow, profitHigh, bakeLossPct],
  );

  const buildAndValidate = () => {
    if (!outputItem) return { error: "Pilih Item Output terlebih dahulu." };
    if (!name.trim()) return { error: "Nama resep wajib diisi." };
    if (rows.length === 0) return { error: "Tambahkan minimal 1 komponen bahan atau kemasan." };
    const ohErr = validateRecipeOverheads(overheadState);
    if (ohErr) return { error: ohErr };
    return {
      payload: buildRecipePayload({
        outputItemId: outputItem.id,
        name,
        mult,
        yieldQty,
        estPrepMinutes,
        overheads: overheadState,
        changeNote,
        ingredients: rows,
      }),
    };
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const checked = buildAndValidate();
      if ("error" in checked) throw new Error(checked.error);
      return mode === "edit" && recipeId
        ? updateRecipe(auth, recipeId, checked.payload)
        : createRecipe(auth, checked.payload);
    },
    onSuccess: (res) => {
      setIsDirty(false);
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
      if (mode === "create" || (recipeId && res.data.id !== recipeId)) {
        router.push(`/recipes/${res.data.id}/edit`);
        return;
      }
      setFeedback({ kind: "success", text: res.message || "Perubahan resep tersimpan." });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan resep." }),
  });

  const revisionMut = useMutation({
    mutationFn: async () => {
      const checked = buildAndValidate();
      if ("error" in checked) throw new Error(checked.error);
      return createRecipeRevision(auth, recipeId ?? "", checked.payload);
    },
    onSuccess: (res) => {
      setIsDirty(false);
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
      router.push(`/recipes/${res.data.id}/edit`);
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal membuat versi baru." }),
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

  if (sourceId && recipeQuery.isLoading) return <SkeletonBlock className="h-96 w-full" />;
  if (sourceId && recipeQuery.isError) {
    return <ErrorState message={recipeQuery.error.message} onRetry={() => void recipeQuery.refetch()} />;
  }

  const existing = mode === "edit" ? recipeQuery.data?.data : undefined;
  const isSubRecipeOutput = outputItem?.item_type === "SUB_RECIPE";
  const formId = "recipe-editor-form";
  const mark = <T,>(setter: (v: T) => void) => (v: T) => {
    setIsDirty(true);
    setter(v);
  };

  const wrapperCls = isFullscreen
    ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6"
    : "";

  return (
    <div ref={scrollContainerRef} className={wrapperCls}>
      <div className="space-y-4">
        <CatalogStickyBar
          backHref="/recipes"
          backLabel="Kembali ke Daftar Resep"
          title={existing ? existing.name : "Buat Resep Baru"}
          subtitle={
            existing
              ? `${existing.output_item_sku} — ${existing.output_item_name} · Versi ${existing.version}`
              : "Rancang komposisi bahan, sub-resep 1 level, susut panggang, dan parameter HPP."
          }
          badgeLabel={existing ? (existing.is_active ? `Aktif v${existing.version}` : `Arsip v${existing.version}`) : "Baru"}
          badgeTone={existing ? (existing.is_active ? "success" : "neutral") : "info"}
          isDirty={isDirty}
          isSaving={saveMut.isPending}
          canSave={perms.canManageCatalog}
          saveLabel={existing && existing.production_batch_count > 0 ? "Simpan Versi Baru" : "Simpan Resep"}
          formId={formId}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          scrollContainerRef={scrollContainerRef}
          extraActions={
            existing && perms.canViewCosts ? (
              <Link
                href={`/hpp-simulator?recipeId=${existing.id}`}
                className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]/50"
              >
                Kalkulator HPP
              </Link>
            ) : undefined
          }
        />

        {catsQuery.isError ? <ErrorState message={catsQuery.error.message} onRetry={() => void catsQuery.refetch()} /> : null}
        {sgQuery.isError ? <ErrorState message={sgQuery.error.message} onRetry={() => void sgQuery.refetch()} /> : null}

        {existing ? (
          <CraftSlidingTabs
            tabs={[
              { id: "editor", label: "Detail & Komposisi" },
              { id: "history", label: "Riwayat & Versi" },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as "editor" | "history")}
          />
        ) : null}

        {activeTab === "history" && existing ? (
          <SurfaceCard className="p-4 sm:p-5">
            <RecipeHistoryTab
              auth={auth}
              recipeId={existing.id}
              canManage={perms.canManageCatalog}
              onActivated={(newId) => router.push(`/recipes/${newId}/edit`)}
            />
          </SurfaceCard>
        ) : (
          <form
            id={formId}
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setFeedback(null);
              saveMut.mutate();
            }}
            className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start"
          >
            <div ref={leftRef} className="space-y-4">
              <SurfaceCard className="space-y-4">
                <h2 className="text-sm font-bold text-[var(--text)]">1. Identitas &amp; Skala Produksi</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-xs font-semibold text-[var(--text)]">Nama Resep *</label>
                    <input
                      value={name}
                      onChange={(e) => mark(setName)(e.target.value)}
                      placeholder="Contoh: Brownies Citra Reguler 20x10"
                      required
                      className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[var(--text)]">Item Output (Produk Jadi / Sub-Resep) *</span>
                      <InfoTooltip content="Setiap item output hanya memiliki maksimal 1 resep aktif. Versi lama otomatis diarsipkan bila Anda membuat versi baru." />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 px-3 py-2">
                      <div className="min-w-0 text-xs">
                        {outputItem ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-[var(--primary)]">{outputItem.sku_code}</span>
                            <span className="font-semibold text-[var(--text)]">{outputItem.name}</span>
                            <StatusBadge label={outputItem.item_type === "SUB_RECIPE" ? "Sub-Resep" : "Produk Jadi"} tone={outputItem.item_type === "SUB_RECIPE" ? "warning" : "success"} />
                          </div>
                        ) : (
                          <span className="text-[var(--text-muted)]">Belum ada item output dipilih</span>
                        )}
                      </div>
                      <ActionButton type="button" variant="secondary" onClick={() => setOutputPickerOpen(true)} className="min-h-8 px-3 text-[11px]">
                        {outputItem ? "Ganti Output" : "Pilih Output"}
                      </ActionButton>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1"><label className="text-xs font-semibold text-[var(--text)]">Skala Resep (x)</label><InfoTooltip content="Faktor pengali untuk bahan yang dicentang 'Ikut Skala'." /></div>
                    <FormattedNumberInput value={mult} allowDecimal onValueChange={mark(setMult)} className={NUM_INPUT} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1"><label className="text-xs font-semibold text-[var(--text)]">Hasil / Batch ({outputItem?.base_unit_code ?? "unit"})</label><InfoTooltip content="Jumlah unit hasil jadi dalam 1 batch setelah dipanggang." /></div>
                    <FormattedNumberInput value={yieldQty} allowDecimal onValueChange={mark(setYieldQty)} className={NUM_INPUT} />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[var(--text)]">Estimasi Durasi Batch (menit)</label>
                    <FormattedNumberInput value={estPrepMinutes} allowDecimal={false} onValueChange={mark(setEstPrepMinutes)} className={NUM_INPUT} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1"><label className="text-xs font-semibold text-[var(--text)]">Susut Panggang (%)</label><InfoTooltip content="Mengurangi berat bersih akhir per unit (0 sampai < 100%). Isi 0 bila tanpa susut." /></div>
                    <FormattedNumberInput value={bakeLossPct} allowDecimal onValueChange={mark(setBakeLossPct)} className={NUM_INPUT} />
                  </div>
                </div>
              </SurfaceCard>

              <SurfaceCard className="space-y-3">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold text-[var(--text)]">2. Parameter Overhead &amp; Margin HPP (%)</h2>
                  <InfoTooltip content="Disimpan permanen per resep. Digunakan oleh Kalkulator HPP dan peringatan Erosi Margin." />
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { label: "Tenaga Low (%)", val: laborLow, set: setLaborLow },
                    { label: "Tenaga High (%)", val: laborHigh, set: setLaborHigh },
                    { label: "Ops Low (%)", val: opsLow, set: setOpsLow },
                    { label: "Ops High (%)", val: opsHigh, set: setOpsHigh },
                    { label: "Risiko (%)", val: riskPct, set: setRiskPct },
                    { label: "Profit Low (%)", val: profitLow, set: setProfitLow },
                    { label: "Profit High (%)", val: profitHigh, set: setProfitHigh },
                  ].map((f) => (
                    <div key={f.label} className="space-y-1">
                      <label className="block text-xs text-[var(--text-muted)]">{f.label}</label>
                      <FormattedNumberInput value={f.val} allowDecimal onValueChange={mark(f.set)} className={NUM_INPUT} />
                    </div>
                  ))}
                </div>
              </SurfaceCard>

              <RecipeIngredientsSection
                auth={auth}
                categories={catsQuery.data?.data ?? []}
                substitutionGroups={sgQuery.data?.data ?? []}
                outputItemId={outputItem?.id ?? ""}
                isSubRecipeOutput={isSubRecipeOutput}
                multiplier={mult}
                canViewCosts={perms.canViewCosts}
                rows={rows}
                onChangeRows={mark(setRows)}
              />
            </div>

            <aside
              ref={asideContentRef}
              style={asideStyle}
              className={`lg:sticky lg:top-20 ${asideScrollCls}`}
            >
              <RecipeSidebar
                mode={mode}
                outputItem={outputItem}
                multiplier={mult}
                yieldQty={yieldQty}
                bakeLossPct={bakeLossPct}
                rows={rows}
                canViewCosts={perms.canViewCosts}
                canSave={perms.canManageCatalog}
                isSaving={saveMut.isPending}
                isSavingRevision={revisionMut.isPending}
                productionBatchCount={existing?.production_batch_count ?? 0}
                changeNote={changeNote}
                onChangeNote={mark(setChangeNote)}
                feedback={feedback}
                onDismissFeedback={() => setFeedback(null)}
                onSaveAsNewVersion={mode === "edit" && existing ? () => revisionMut.mutate() : undefined}
              />
            </aside>
          </form>
        )}

        <InventoryItemPickerModal
          open={outputPickerOpen}
          auth={auth}
          categories={catsQuery.data?.data ?? []}
          excludeType=""
          typeFilterOptions={RECIPE_OUTPUT_TYPE_OPTIONS}
          defaultItemType="FINISHED_GOOD"
          title="Pilih Item Output Resep"
          onClose={() => setOutputPickerOpen(false)}
          onSelect={(it) => mark(setOutputItem)(it)}
        />
      </div>
    </div>
  );
}
