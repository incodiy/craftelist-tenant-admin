"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CraftInspector } from "@craftelist/ui";
import {
  ActionButton,
  ArrowLeft,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  Maximize2,
  Minimize2,
  Plus,
  Save,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { type MasterRefItem } from "@/lib/f3-api";
import {
  clonePlanScenario,
  createProductPlan,
  deletePlanScenario,
  getProductPlan,
  listSubstitutionGroups,
  updatePlanScenario,
  updateProductPlan,
} from "@/lib/product-studio-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { IngredientPriceDrawer } from "./IngredientPriceDrawer";
import {
  buildConceptNotesDraft,
  defaultScenarioForm,
  formLinesToPayload,
  formToScenarioPatch,
  formatRp,
  PLAN_STATUS_META,
  scenarioToForm,
  type PlanScenarioFormState,
} from "./plan-helpers";
import { PlanCompareDrawer } from "./PlanCompareDrawer";
import { PlanOverheadChannelTab } from "./PlanOverheadChannelTab";
import { PlanPromoteModal } from "./PlanPromoteModal";
import { PlanRecipeLinesTab } from "./PlanRecipeLinesTab";
import { PlanTargetTab } from "./PlanTargetTab";
import { StudioCanvasSidebar } from "./StudioCanvasSidebar";
import { StudioStepperBar } from "./StudioStepperBar";
import { useInventoryItemLookup } from "./useInventoryItemLookup";
import {
  useStudioCodeCheck,
  useStudioFullscreen,
  useStudioSimulation,
} from "./useProductStudioState";

type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function ProductStudioPage({
  mode,
  planId,
}: {
  mode: "create" | "edit";
  planId?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);

  const auth = useMemo(
    () => ({ token: accessToken, tenantId: activeTenantId }),
    [accessToken, activeTenantId],
  );
  const isOwner = !activeRole || activeRole.toUpperCase() === "OWNER";
  const authedOwner = Boolean(accessToken && activeTenantId && isOwner);

  const [tab, setTab] = useState("target");
  const [planCode, setPlanCode] = useState("");
  const [codeManual, setCodeManual] = useState(mode === "edit");
  const [planName, setPlanName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [outputUnitId, setOutputUnitId] = useState("");
  const [estPrepMinutes, setEstPrepMinutes] = useState("0");
  const [planNotes, setPlanNotes] = useState("");
  const [notesManual, setNotesManual] = useState(mode === "edit");
  const [activeScenId, setActiveScenId] = useState<string>("");
  const [scenForm, setScenForm] = useState<PlanScenarioFormState>(defaultScenarioForm());
  const [hydratedKey, setHydratedKey] = useState("");
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const [priceDrawer, setPriceDrawer] = useState<{ open: boolean; lineIdx: number; itemId: string | null }>({
    open: false, lineIdx: -1, itemId: null,
  });
  const [compareOpen, setCompareOpen] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [delScenOpen, setDelScenOpen] = useState(false);

  const { isFullscreen, toggleFullscreen } = useStudioFullscreen();

  const planQ = useQuery({
    queryKey: ["tenant", "product-plan-detail", activeTenantId, planId],
    queryFn: () => getProductPlan(auth, planId!),
    enabled: mode === "edit" && Boolean(planId) && authedOwner,
  });
  const catsQ = useQuery({
    queryKey: ["tenant", "masters", "categories", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth),
    enabled: authedOwner,
  });
  const unitsQ = useQuery({
    queryKey: ["tenant", "masters", "units", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/units?page=1&per_page=100", { method: "GET" }, auth),
    enabled: authedOwner,
  });
  const sgQ = useQuery({
    queryKey: ["tenant", "substitution-groups", activeTenantId],
    queryFn: () => listSubstitutionGroups(auth),
    enabled: authedOwner,
  });
  const selectedItemIds = useMemo(
    () => scenForm.lines.map((l) => l.inventory_item_id).filter(Boolean),
    [scenForm.lines],
  );
  const { itemMap, lookupError, retryLookup, registerItem } = useInventoryItemLookup({
    enabled: authedOwner,
    auth,
    itemIds: selectedItemIds,
  });

  const plan = mode === "edit" ? planQ.data?.data : undefined;
  const isLaunched = plan?.status === "LAUNCHED";

  useEffect(() => {
    if (!plan) return;
    const chosen = plan.scenarios.find((s) => s.id === activeScenId) ?? plan.scenarios[0];
    if (!chosen) return;
    const nextKey = `${plan.id}:${chosen.id}:${plan.updated_at}`;
    if (hydratedKey === nextKey) return;
    setPlanCode(plan.code ?? "");
    setCodeManual(Boolean(plan.code));
    setPlanName(plan.name);
    setCategoryId(plan.category_id);
    setOutputUnitId(plan.output_unit_id);
    setEstPrepMinutes(String(plan.estimated_prep_minutes ?? 0));
    setPlanNotes(plan.notes ?? "");
    setNotesManual(Boolean(plan.notes?.trim()));
    setActiveScenId(chosen.id);
    setScenForm(scenarioToForm(chosen));
    setHydratedKey(nextKey);
  }, [plan, activeScenId, hydratedKey]);

  const onAutoFillCode = useCallback((code: string) => setPlanCode(code), []);
  const onManualGenCode = useCallback((code: string) => {
    setPlanCode(code);
    setCodeManual(true);
  }, []);

  const { codeCheck, codeChecking, handleGenerateCode } = useStudioCodeCheck({
    enabled: authedOwner && !isLaunched,
    mode,
    planId,
    planName,
    planCode,
    codeManual,
    auth,
    onAutoFill: onAutoFillCode,
    onManualGenerate: onManualGenCode,
  });

  const { simData, prevHppLow, simLoading, simError, validLineCount } = useStudioSimulation({
    enabled: authedOwner,
    planCode,
    scenForm,
    auth,
  });

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!planName.trim()) throw new Error("Nama rencana produk wajib diisi.");
      if (!categoryId || !outputUnitId) throw new Error("Pilih kategori dan satuan hasil terlebih dahulu.");
      if (mode === "create") {
        const res = await createProductPlan(auth, {
          code: planCode.trim() || undefined,
          name: planName.trim(),
          category_id: categoryId,
          output_unit_id: outputUnitId,
          estimated_prep_minutes: Math.max(0, Math.floor(Number(estPrepMinutes) || 0)),
          notes: planNotes.trim() || undefined,
          initial_scenario_name: scenForm.name.trim() || "Standar",
          lines: formLinesToPayload(scenForm.lines),
        });
        return { kind: "created" as const, data: res.data };
      }
      await updateProductPlan(auth, planId!, {
        code: planCode.trim() || undefined,
        name: planName.trim(),
        category_id: categoryId,
        output_unit_id: outputUnitId,
        estimated_prep_minutes: Math.max(0, Math.floor(Number(estPrepMinutes) || 0)),
        notes: planNotes.trim() || undefined,
        clear_notes: planNotes.trim() === "",
      });
      const res = await updatePlanScenario(auth, planId!, activeScenId, formToScenarioPatch(scenForm));
      return { kind: "updated" as const, data: res.data };
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plans"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] });
      if (res.kind === "created") router.push(`/catalog/plans/${res.data.id}`);
      else setFeedback({ kind: "success", text: "Rencana & skenario berhasil disimpan." });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan rencana." }),
  });

  const cloneScenMut = useMutation({
    mutationFn: () => clonePlanScenario(auth, planId!, activeScenId, `${scenForm.name.slice(0, 65)} (Varian)`),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] });
      const newest = res.data.scenarios[res.data.scenarios.length - 1];
      if (newest) { setActiveScenId(newest.id); setScenForm(scenarioToForm(newest)); setHydratedKey(""); }
      setFeedback({ kind: "success", text: "Skenario baru berhasil dikloning." });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mengkloning skenario." }),
  });

  const delScenMut = useMutation({
    mutationFn: () => deletePlanScenario(auth, planId!, activeScenId),
    onSuccess: () => {
      setDelScenOpen(false); setActiveScenId(""); setHydratedKey("");
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] });
      setFeedback({ kind: "success", text: "Skenario dihapus." });
    },
    onError: (err) => {
      setDelScenOpen(false);
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus skenario." });
    },
  });

  const cats = catsQ.data?.data ?? [];
  const units = unitsQ.data?.data ?? [];
  const catLabel = cats.find((c) => c.id === categoryId)?.name ?? "";
  const unitObj = units.find((u) => u.id === outputUnitId);
  const unitLabel = unitObj?.code ?? "";
  const unitFullLabel = unitObj ? (unitObj.code ? `${unitObj.name} (${unitObj.code})` : unitObj.name) : "";

  useEffect(() => {
    if (!authedOwner || isLaunched || notesManual) return;
    const draft = buildConceptNotesDraft({
      name: planName,
      code: planCode,
      categoryName: catLabel,
      unitLabel: unitFullLabel,
      fulfillmentMode: scenForm.fulfillment_mode,
    });
    setPlanNotes(draft);
  }, [authedOwner, isLaunched, notesManual, planName, planCode, catLabel, unitFullLabel, scenForm.fulfillment_mode]);

  const handleRegenerateNotes = useCallback(() => {
    setNotesManual(false);
    setPlanNotes(
      buildConceptNotesDraft({
        name: planName,
        code: planCode,
        categoryName: catLabel,
        unitLabel: unitFullLabel,
        fulfillmentMode: scenForm.fulfillment_mode,
      }),
    );
  }, [planName, planCode, catLabel, unitFullLabel, scenForm.fulfillment_mode]);

  const handleResetCodeAuto = useCallback(() => {
    setCodeManual(false);
  }, []);

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk menggunakan Product Studio." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">Masuk</Link>
      </SurfaceCard>
    );
  }
  if (!isOwner) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Akses Khusus Owner" description="Halaman ini memuat harga supplier & proyeksi margin sensitif." />
      </SurfaceCard>
    );
  }
  if (mode === "edit" && planQ.isLoading) return <SkeletonBlock className="h-[520px] w-full rounded-2xl" />;
  if (mode === "edit" && planQ.isError) return <ErrorState message={planQ.error.message} onRetry={() => void planQ.refetch()} />;

  const statusMeta = PLAN_STATUS_META[plan?.status ?? "DRAFT"] ?? { label: "Draft R&D", tone: "neutral" as const };
  const applySuggested = (price: number) =>
    setScenForm((prev) => ({
      ...prev,
      selling_price_low: String(price),
      selling_price_high: String(Math.max(price, Number(prev.selling_price_high) || price)),
    }));

  const rootCls = isFullscreen
    ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6 space-y-4"
    : "space-y-4";

  return (
    <CraftInspector accentColor="var(--primary)" showBadges>
      <section className={rootCls}>
        <header className={`flex flex-wrap items-start justify-between gap-3 ${isFullscreen ? "sticky top-0 z-20 -mx-4 border-b border-[var(--border)] bg-[var(--canvas)]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6" : ""}`}>
          <div className="space-y-1">
            {!isFullscreen ? (
              <Link href="/catalog/plans" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Kembali ke Daftar Rencana Produk
              </Link>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl">
                {mode === "create" ? "Product Studio Baru" : plan?.name ?? "Product Studio"}
              </h1>
              <StatusBadge label={statusMeta.label} tone={statusMeta.tone} dot />
              {isFullscreen && simData ? (
                <span className="rounded-lg border border-[var(--primary)]/35 bg-[var(--primary)]/10 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-[var(--primary)]">
                  HPP {formatRp(simData.active_hpp_unit_low)}/unit
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ActionButton type="button" variant="secondary" onClick={toggleFullscreen} title={isFullscreen ? "Keluar layar penuh (Esc)" : "Perluas ke mode layar penuh"} className="min-h-10 gap-1.5">
              {isFullscreen ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden sm:inline">{isFullscreen ? "Keluar (Esc)" : "Layar Penuh"}</span>
            </ActionButton>
            {mode === "edit" && (plan?.scenarios.length ?? 0) > 1 ? (
              <ActionButton type="button" variant="secondary" onClick={() => setCompareOpen(true)} className="min-h-10">
                Bandingkan ({plan?.scenarios.length})
              </ActionButton>
            ) : null}
            {!isLaunched ? (
              <ActionButton type="button" disabled={saveMut.isPending} onClick={() => saveMut.mutate()} className="min-h-10 gap-1.5">
                <Save className="h-4 w-4" aria-hidden="true" />
                {saveMut.isPending ? "Menyimpan..." : mode === "create" ? "Buat Rencana" : "Simpan Skenario"}
              </ActionButton>
            ) : null}
            {mode === "edit" && !isLaunched ? (
              <ActionButton type="button" variant="secondary" disabled={validLineCount === 0} onClick={() => setPromoteOpen(true)} className="min-h-10 border-[var(--success)]/50 bg-[var(--success-bg)]/60 text-[var(--success-fg)]">
                Luncurkan ke Katalog
              </ActionButton>
            ) : null}
          </div>
        </header>

        <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
        {catsQ.isError ? <ErrorState message={catsQ.error.message} onRetry={() => void catsQ.refetch()} /> : null}
        {unitsQ.isError ? <ErrorState message={unitsQ.error.message} onRetry={() => void unitsQ.refetch()} /> : null}
        {lookupError ? <ErrorState message={lookupError.message} onRetry={retryLookup} /> : null}

        <StudioStepperBar
          hasIdentity={Boolean(planName.trim() && categoryId && outputUnitId)}
          hasLines={validLineCount > 0}
          lineCount={scenForm.lines.length}
          hasPrice={Number(scenForm.selling_price_low) > 0}
          isHealthyMargin={Boolean(simData && !simData.price_not_set && !simData.is_margin_erosion)}
          isLaunched={isLaunched}
          canPromote={mode === "edit" && !isLaunched && validLineCount > 0}
          activeTab={tab}
          onSelectTab={setTab}
          onOpenPromote={() => setPromoteOpen(true)}
        />

        {mode === "edit" && plan ? (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
            {plan.scenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => { setActiveScenId(sc.id); setScenForm(scenarioToForm(sc)); setHydratedKey(`${plan.id}:${sc.id}:${plan.updated_at}`); }}
                className={`min-h-9 rounded-xl px-3 text-xs font-semibold transition ${sc.id === activeScenId ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--primary)]/40"}`}
              >
                {sc.name}
              </button>
            ))}
            {!isLaunched ? (
              <>
                <button type="button" disabled={cloneScenMut.isPending} onClick={() => cloneScenMut.mutate()} className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-dashed border-[var(--border)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--primary)]">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Kloning Skenario
                </button>
                {plan.scenarios.length > 1 ? (
                  <button type="button" onClick={() => setDelScenOpen(true)} aria-label="Hapus skenario aktif" className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--danger)]/35 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        <div className={`grid items-start gap-5 ${isFullscreen ? "lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_460px]" : "lg:grid-cols-[minmax(0,1fr)_400px]"}`}>
          <div className="min-w-0 space-y-4">
            {tab === "target" ? (
              <PlanTargetTab
                planCode={planCode} planName={planName} categoryId={categoryId} outputUnitId={outputUnitId}
                estPrepMinutes={estPrepMinutes} planNotes={planNotes} categories={cats} units={units}
                scenario={scenForm} simulation={simData} codeCheck={codeCheck} codeChecking={codeChecking}
                codeManual={codeManual} disabled={isLaunched} onGenerateCode={handleGenerateCode}
                onResetCodeAuto={handleResetCodeAuto} onRegenerateNotes={handleRegenerateNotes}
                onPlanChange={(p) => {
                  if (p.code !== undefined) { setPlanCode(p.code); setCodeManual(true); }
                  if (p.name !== undefined) setPlanName(p.name);
                  if (p.categoryId !== undefined) setCategoryId(p.categoryId);
                  if (p.outputUnitId !== undefined) setOutputUnitId(p.outputUnitId);
                  if (p.estPrepMinutes !== undefined) setEstPrepMinutes(p.estPrepMinutes);
                  if (p.notes !== undefined) { setPlanNotes(p.notes); setNotesManual(true); }
                }}
                onScenarioChange={(p) => setScenForm((prev) => ({ ...prev, ...p }))}
              />
            ) : null}
            {tab === "lines" ? (
              <PlanRecipeLinesTab
                auth={auth}
                lines={scenForm.lines} itemMap={itemMap} categories={cats}
                substitutionGroups={sgQ.data?.data ?? []} simulation={simData} disabled={isLaunched}
                onRegisterItem={registerItem}
                onChangeLines={(next) => setScenForm((prev) => ({ ...prev, lines: next }))}
                onOpenPriceDrawer={(lineIdx, itemId) => setPriceDrawer({ open: true, lineIdx, itemId })}
              />
            ) : null}
            {tab === "overhead" ? (
              <PlanOverheadChannelTab
                scenario={scenForm} simulation={simData} disabled={isLaunched}
                onScenarioChange={(p) => setScenForm((prev) => ({ ...prev, ...p }))}
                onApplySuggestedPrice={applySuggested}
              />
            ) : null}
          </div>

          <aside className="lg:sticky lg:top-20 lg:self-start">
            <StudioCanvasSidebar
              auth={auth}
              planName={planName} planCode={planCode} categoryLabel={catLabel} unitLabel={unitLabel}
              fulfillmentMode={scenForm.fulfillment_mode} estPrepMinutes={estPrepMinutes}
              scenario={scenForm}
              simulation={simData} prevHppUnitLow={prevHppLow} isLoading={simLoading} error={simError}
              hasLines={validLineCount > 0} disabled={isLaunched}
              onRetry={() => setScenForm((p) => ({ ...p }))}
              onGoToTab={setTab}
              onApplySuggestedPrice={applySuggested}
            />
          </aside>
        </div>

        <IngredientPriceDrawer
          open={priceDrawer.open} itemId={priceDrawer.itemId} auth={auth}
          substitutionGroupId={scenForm.lines[priceDrawer.lineIdx]?.substitution_group_id || null}
          disableSubstitution={Boolean(scenForm.lines[priceDrawer.lineIdx]?.disable_substitution)}
          batchQty={scenForm.lines[priceDrawer.lineIdx]?.qty_per_base_recipe || null}
          onClose={() => setPriceDrawer({ open: false, lineIdx: -1, itemId: null })}
          onSelectQuote={(q) => setScenForm((prev) => ({ ...prev, lines: prev.lines.map((l, i) => i === priceDrawer.lineIdx ? { ...l, selected_supplier_price_id: q.id, override_unit_cost: "" } : l) }))}
          onSwapItem={(newId, quoteId) => setScenForm((prev) => ({ ...prev, lines: prev.lines.map((l, i) => i === priceDrawer.lineIdx ? { ...l, inventory_item_id: newId, selected_supplier_price_id: quoteId ?? "", override_unit_cost: "" } : l) }))}
          onUseReference={() => setScenForm((prev) => ({ ...prev, lines: prev.lines.map((l, i) => i === priceDrawer.lineIdx ? { ...l, selected_supplier_price_id: "", override_unit_cost: "" } : l) }))}
        />

        {plan ? (
          <>
            <PlanCompareDrawer open={compareOpen} planCode={planCode} scenarios={plan.scenarios} auth={auth} onClose={() => setCompareOpen(false)} />
            <PlanPromoteModal
              open={promoteOpen} planId={plan.id} planName={plan.name} scenarioId={activeScenId} scenarioName={scenForm.name}
              suggestedPrice={scenForm.selling_price_low !== "0" ? scenForm.selling_price_low : simData?.benchmark_price_unit ?? "0"}
              auth={auth} onClose={() => setPromoteOpen(false)}
              onPromoted={(res) => {
                setFeedback({ kind: "success", text: `Berhasil diluncurkan ke katalog aktif (resep ID: ${res.launched_recipe_id.slice(0, 8)}…).` });
                void qc.invalidateQueries({ queryKey: ["tenant", "product-plans"] });
                void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] });
              }}
            />
          </>
        ) : null}

        <ConfirmDialog
          open={delScenOpen} title={`Hapus skenario "${scenForm.name}"?`}
          description="Skenario lain pada rencana produk ini tetap aman."
          confirmLabel={delScenMut.isPending ? "Menghapus..." : "Hapus"}
          onCancel={() => setDelScenOpen(false)} onConfirm={() => delScenMut.mutate()}
        />
      </section>
    </CraftInspector>
  );
}
