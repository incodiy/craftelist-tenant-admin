"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CraftInspector } from "@craftelist/ui";
import {
  ConfirmDialog, EmptyState, ErrorState, FeedbackBanner, Plus,
  SkeletonBlock, SurfaceCard, Trash2,
} from "@craftelist/ui/primitives";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import type { MasterRefItem } from "@/lib/f3-api";
import {
  clonePlanScenario, createProductPlan, deletePlanScenario, getProductPlan,
  listSubstitutionGroups, updatePlanScenario, updateProductPlan,
} from "@/lib/product-studio-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { IngredientPriceDrawer } from "./IngredientPriceDrawer";
import {
  buildConceptNotesDraft, defaultScenarioForm, formLinesToPayload,
  formToScenarioPatch, PLAN_STATUS_META, scenarioToForm, type PlanScenarioFormState,
} from "./plan-helpers";
import { PlanCompareDrawer } from "./PlanCompareDrawer";
import { PlanImageCard } from "./PlanImageCard";
import { PlanOverheadChannelTab } from "./PlanOverheadChannelTab";
import { PlanPromoteModal } from "./PlanPromoteModal";
import { PlanRecipeLinesTab } from "./PlanRecipeLinesTab";
import { PlanTargetTab } from "./PlanTargetTab";
import {
  bepDtoToForm, bepFormToDto, buildStudioDirtySnapshot,
  defaultBepConfigState, evaluateStudioStepStates, type BepConfigFormState,
} from "./studio-enh14-helpers";
import { StudioCanvasSidebar } from "./StudioCanvasSidebar";
import { StudioStepperBar } from "./StudioStepperBar";
import { StudioStickyHeader } from "./StudioStickyHeader";
import { StudioTabFooterNav } from "./StudioTabFooterNav";
import { useInventoryItemLookup } from "./useInventoryItemLookup";
import { useStudioCodeCheck, useStudioSimulation } from "./useProductStudioState";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";

type FeedbackState = { kind: "success" | "error"; text: string } | null;
type StudioTabKey = "target" | "lines" | "overhead";

export function ProductStudioPage({ mode, planId }: { mode: "create" | "edit"; planId?: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);

  const auth = useMemo(() => ({ token: accessToken, tenantId: activeTenantId }), [accessToken, activeTenantId]);
  const isOwner = !activeRole || activeRole.toUpperCase() === "OWNER";
  const authedOwner = Boolean(accessToken && activeTenantId && isOwner);

  const [tab, setTab] = useState<StudioTabKey>("target");
  const [visitedOverhead, setVisitedOverhead] = useState(mode === "edit");
  const [headerStuck, setHeaderStuck] = useState(false);

  const [planCode, setPlanCode] = useState("");
  const [codeManual, setCodeManual] = useState(mode === "edit");
  const [planName, setPlanName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [outputUnitId, setOutputUnitId] = useState("");
  const [estPrepMinutes, setEstPrepMinutes] = useState("0");
  const [planNotes, setPlanNotes] = useState("");
  const [notesManual, setNotesManual] = useState(mode === "edit");
  const [imageAssetId, setImageAssetId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [clearImage, setClearImage] = useState(false);
  const [activeScenId, setActiveScenId] = useState("");
  const [scenForm, setScenForm] = useState<PlanScenarioFormState>(defaultScenarioForm());
  const [bepConfig, setBepConfig] = useState<BepConfigFormState>(defaultBepConfigState());
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hydratedKey, setHydratedKey] = useState("");
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const [priceDrawer, setPriceDrawer] = useState<{ open: boolean; lineIdx: number; itemId: string | null }>({ open: false, lineIdx: -1, itemId: null });
  const [compareOpen, setCompareOpen] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [delScenOpen, setDelScenOpen] = useState(false);
  const [softGuardOpen, setSoftGuardOpen] = useState(false);

  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(`${tab}:${mode}:${isFullscreen}`);
  const handleSelectTab = useCallback((next: StudioTabKey) => {
    setTab(next);
    if (next === "overhead") setVisitedOverhead(true);
  }, []);

  const planQ = useQuery({ queryKey: ["tenant", "product-plan-detail", activeTenantId, planId], queryFn: () => getProductPlan(auth, planId!), enabled: mode === "edit" && Boolean(planId) && authedOwner });
  const catsQ = useQuery({ queryKey: ["tenant", "masters", "categories", activeTenantId], queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth), enabled: authedOwner });
  const unitsQ = useQuery({ queryKey: ["tenant", "masters", "units", activeTenantId], queryFn: () => tenantRequest<MasterRefItem[]>("/masters/units?page=1&per_page=100", { method: "GET" }, auth), enabled: authedOwner });
  const sgQ = useQuery({ queryKey: ["tenant", "substitution-groups", activeTenantId], queryFn: () => listSubstitutionGroups(auth), enabled: authedOwner });

  const selectedItemIds = useMemo(() => scenForm.lines.map((l) => l.inventory_item_id).filter(Boolean), [scenForm.lines]);
  const { itemMap, lookupError, retryLookup, registerItem } = useInventoryItemLookup({ enabled: authedOwner, auth, itemIds: selectedItemIds });

  const plan = mode === "edit" ? planQ.data?.data : undefined;
  const isLaunched = plan?.status === "LAUNCHED";

  const currentSnapshot = useMemo(
    () => buildStudioDirtySnapshot({ planCode, planName, categoryId, outputUnitId, estPrepMinutes, planNotes, imageAssetId, scenario: scenForm, bepConfig }),
    [planCode, planName, categoryId, outputUnitId, estPrepMinutes, planNotes, imageAssetId, scenForm, bepConfig],
  );
  const isDirty = mode === "create"
    ? Boolean(planName.trim() || categoryId || outputUnitId || imageAssetId || scenForm.lines.length > 0)
    : Boolean(savedSnapshot && currentSnapshot !== savedSnapshot);
  useUnsavedChangesGuard(isDirty && !isLaunched);

  useEffect(() => {
    if (!plan) return;
    const chosen = plan.scenarios.find((s) => s.id === activeScenId) ?? plan.scenarios[0];
    if (!chosen) return;
    const nextKey = `${plan.id}:${chosen.id}:${plan.updated_at}`;
    if (hydratedKey === nextKey) return;
    const nextCode = plan.code ?? "";
    const nextNotes = plan.notes ?? "";
    const nextPrep = String(plan.estimated_prep_minutes ?? 0);
    const nextImgId = plan.image_asset_id ?? null;
    const nextImgUrl = plan.image_url ?? null;
    const nextScen = scenarioToForm(chosen);
    const nextBep = bepDtoToForm(chosen.bep_config_json);
    setPlanCode(nextCode); setCodeManual(Boolean(nextCode)); setPlanName(plan.name);
    setCategoryId(plan.category_id); setOutputUnitId(plan.output_unit_id);
    setEstPrepMinutes(nextPrep); setPlanNotes(nextNotes); setNotesManual(Boolean(nextNotes.trim()));
    setImageAssetId(nextImgId); setImageUrl(nextImgUrl); setClearImage(false);
    setActiveScenId(chosen.id); setScenForm(nextScen); setBepConfig(nextBep);
    setSavedSnapshot(buildStudioDirtySnapshot({ planCode: nextCode, planName: plan.name, categoryId: plan.category_id, outputUnitId: plan.output_unit_id, estPrepMinutes: nextPrep, planNotes: nextNotes, imageAssetId: nextImgId, scenario: nextScen, bepConfig: nextBep }));
    setLastSavedAt(new Date(plan.updated_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
    setHydratedKey(nextKey);
  }, [plan, activeScenId, hydratedKey]);

  const onAutoFillCode = useCallback((code: string) => setPlanCode(code), []);
  const onManualGenCode = useCallback((code: string) => { setPlanCode(code); setCodeManual(true); }, []);
  const { codeCheck, codeChecking, handleGenerateCode } = useStudioCodeCheck({
    enabled: authedOwner && !isLaunched, mode, planId, planName, planCode, codeManual, auth,
    onAutoFill: onAutoFillCode, onManualGenerate: onManualGenCode,
  });
  const { simData, prevHppLow, simLoading, simError, validLineCount } = useStudioSimulation({ enabled: authedOwner, planCode, scenForm, auth });

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!planName.trim()) throw new Error("Nama rencana produk wajib diisi.");
      if (!categoryId || !outputUnitId) throw new Error("Pilih kategori dan satuan hasil terlebih dahulu.");
      const bepDto = bepFormToDto(bepConfig);
      const scenPatch = { ...formToScenarioPatch(scenForm), bep_config_json: bepDto };
      if (mode === "create") {
        const res = await createProductPlan(auth, {
          code: planCode.trim() || undefined, name: planName.trim(), category_id: categoryId, output_unit_id: outputUnitId,
          estimated_prep_minutes: Math.max(0, Math.floor(Number(estPrepMinutes) || 0)),
          image_asset_id: clearImage ? null : imageAssetId,
          notes: planNotes.trim() || undefined, initial_scenario_name: scenForm.name.trim() || "Standar",
          initial_scenario: scenPatch, lines: formLinesToPayload(scenForm.lines),
        });
        return { kind: "created" as const, data: res.data };
      }
      await updateProductPlan(auth, planId!, {
        code: planCode.trim() || undefined, name: planName.trim(), category_id: categoryId, output_unit_id: outputUnitId,
        estimated_prep_minutes: Math.max(0, Math.floor(Number(estPrepMinutes) || 0)),
        image_asset_id: clearImage ? null : imageAssetId, clear_image: clearImage,
        notes: planNotes.trim() || undefined, clear_notes: planNotes.trim() === "",
      });
      const res = await updatePlanScenario(auth, planId!, activeScenId, scenPatch);
      return { kind: "updated" as const, data: res.data };
    },
    onSuccess: (res) => {
      setSoftGuardOpen(false);
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plans"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] });
      if (res.kind === "created") {
        router.push(`/catalog/plans/${res.data.id}`);
      } else {
        setSavedSnapshot(currentSnapshot);
        setLastSavedAt(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
        setFeedback({ kind: "success", text: "Perubahan rencana, skenario & konfigurasi BEP berhasil disimpan." });
      }
    },
    onError: (err) => { setSoftGuardOpen(false); setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan rencana." }); },
  });

  const handleRequestSave = useCallback(() => {
    if (mode === "create" && (validLineCount === 0 || !visitedOverhead)) {
      setSoftGuardOpen(true);
      return;
    }
    saveMut.mutate();
  }, [mode, validLineCount, visitedOverhead, saveMut]);

  const cloneScenMut = useMutation({
    mutationFn: () => clonePlanScenario(auth, planId!, activeScenId, `${scenForm.name.slice(0, 65)} (Varian)`),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] });
      const newest = res.data.scenarios[res.data.scenarios.length - 1];
      if (newest) { setActiveScenId(newest.id); setScenForm(scenarioToForm(newest)); setBepConfig(bepDtoToForm(newest.bep_config_json)); setHydratedKey(""); }
      setFeedback({ kind: "success", text: "Skenario baru berhasil dikloning (termasuk setting BEP)." });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mengkloning skenario." }),
  });

  const delScenMut = useMutation({
    mutationFn: () => deletePlanScenario(auth, planId!, activeScenId),
    onSuccess: () => { setDelScenOpen(false); setActiveScenId(""); setHydratedKey(""); void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] }); setFeedback({ kind: "success", text: "Skenario dihapus." }); },
    onError: (err) => { setDelScenOpen(false); setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus skenario." }); },
  });

  const cats = catsQ.data?.data ?? [];
  const units = unitsQ.data?.data ?? [];
  const catLabel = cats.find((c) => c.id === categoryId)?.name ?? "";
  const unitObj = units.find((u) => u.id === outputUnitId);
  const unitLabel = unitObj?.code ?? "";
  const unitFullLabel = unitObj ? (unitObj.code ? `${unitObj.name} (${unitObj.code})` : unitObj.name) : "";

  useEffect(() => {
    if (!authedOwner || isLaunched || notesManual) return;
    setPlanNotes(buildConceptNotesDraft({ name: planName, code: planCode, categoryName: catLabel, unitLabel: unitFullLabel, fulfillmentMode: scenForm.fulfillment_mode }));
  }, [authedOwner, isLaunched, notesManual, planName, planCode, catLabel, unitFullLabel, scenForm.fulfillment_mode]);

  const handleRegenerateNotes = useCallback(() => {
    setNotesManual(false);
    setPlanNotes(buildConceptNotesDraft({ name: planName, code: planCode, categoryName: catLabel, unitLabel: unitFullLabel, fulfillmentMode: scenForm.fulfillment_mode }));
  }, [planName, planCode, catLabel, unitFullLabel, scenForm.fulfillment_mode]);
  const handleResetCodeAuto = useCallback(() => setCodeManual(false), []);

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk menggunakan Product Studio." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">Masuk</Link>
      </SurfaceCard>
    );
  }
  if (!isOwner) return <SurfaceCard className="mx-auto max-w-lg p-6"><EmptyState title="Akses Khusus Owner" description="Halaman ini memuat harga supplier & proyeksi margin sensitif." /></SurfaceCard>;
  if (mode === "edit" && planQ.isLoading) return <SkeletonBlock className="h-[520px] w-full rounded-2xl" />;
  if (mode === "edit" && planQ.isError) return <ErrorState message={planQ.error.message} onRetry={() => void planQ.refetch()} />;

  const statusMeta = PLAN_STATUS_META[plan?.status ?? "DRAFT"] ?? { label: "Draft R&D", tone: "neutral" as const };
  const canPromote = mode === "edit" && !isLaunched && validLineCount > 0;
  const stepStates = evaluateStudioStepStates({
    hasIdentity: Boolean(planName.trim() && categoryId && outputUnitId),
    hasLines: validLineCount > 0,
    hasPrice: Number(scenForm.selling_price_low) > 0,
    isHealthyMargin: Boolean(simData && !simData.price_not_set && !simData.is_margin_erosion),
    isLaunched,
    canPromote,
    visitedOverhead,
  });
  const saveLabel = saveMut.isPending
    ? "Menyimpan..."
    : mode === "create"
      ? "Simpan Draft"
      : isDirty
        ? "Simpan Perubahan"
        : "Tersimpan";
  const saveHint = mode === "create"
    ? "Tersimpan aman sebagai Draft R&D — belum tampil di POS atau Storefront."
    : lastSavedAt
      ? `Terakhir disimpan pukul ${lastSavedAt}`
      : "Simpan seluruh perubahan skenario & BEP.";
  const applySuggested = (price: number) =>
    setScenForm((prev) => ({ ...prev, selling_price_low: String(price), selling_price_high: String(Math.max(price, Number(prev.selling_price_high) || price)) }));

  const rootCls = isFullscreen ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6 flex flex-col gap-4" : "flex flex-col gap-4";
  const asideTopCls = isFullscreen ? (headerStuck ? "lg:top-[68px]" : "lg:top-6") : (headerStuck ? "lg:top-[128px]" : "lg:top-20");

  return (
    <CraftInspector accentColor="var(--primary)" showBadges>
      <section ref={scrollContainerRef} className={rootCls}>
        <StudioStickyHeader
          mode={mode} isFullscreen={isFullscreen} scrollContainerRef={scrollContainerRef} title={mode === "create" ? "Product Studio Baru" : plan?.name ?? "Product Studio"}
          statusLabel={statusMeta.label} statusTone={statusMeta.tone} hppUnitLow={simData?.active_hpp_unit_low ?? null}
          activeTab={tab} lineCount={scenForm.lines.length} stepStates={stepStates} isDirty={isDirty}
          isLaunched={isLaunched} isSaving={saveMut.isPending} saveLabel={saveLabel} saveHint={saveHint}
          canCompare={mode === "edit" && (plan?.scenarios.length ?? 0) > 1} scenarioCount={plan?.scenarios.length ?? 0}
          canPromote={canPromote} onToggleFullscreen={toggleFullscreen} onSave={handleRequestSave}
          onOpenCompare={() => setCompareOpen(true)} onOpenPromote={() => setPromoteOpen(true)}
          onSelectTab={handleSelectTab} onStickyChange={setHeaderStuck}
          fullStepper={
            <StudioStepperBar
              stepStates={stepStates} lineCount={scenForm.lines.length} isLaunched={isLaunched}
              canPromote={canPromote} activeTab={tab} onSelectTab={handleSelectTab} onOpenPromote={() => setPromoteOpen(true)}
            />
          }
        />

        <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
        {catsQ.isError ? <ErrorState message={catsQ.error.message} onRetry={() => void catsQ.refetch()} /> : null}
        {unitsQ.isError ? <ErrorState message={unitsQ.error.message} onRetry={() => void unitsQ.refetch()} /> : null}
        {lookupError ? <ErrorState message={lookupError.message} onRetry={retryLookup} /> : null}

        {mode === "edit" && plan ? (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
            {plan.scenarios.map((sc) => (
              <button
                key={sc.id} type="button"
                onClick={() => { setActiveScenId(sc.id); setScenForm(scenarioToForm(sc)); setBepConfig(bepDtoToForm(sc.bep_config_json)); setHydratedKey(`${plan.id}:${sc.id}:${plan.updated_at}`); }}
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
          <div ref={leftRef} className="min-w-0 space-y-4">
            {tab === "target" ? (
              <>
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
                <PlanImageCard
                  auth={auth} planName={planName} imageAssetId={imageAssetId} imageUrl={imageUrl} disabled={isLaunched}
                  onUploaded={(res) => { setImageAssetId(res.id); setImageUrl(res.url); setClearImage(false); setFeedback({ kind: "success", text: "Foto terunggah. Klik Simpan untuk menerapkan ke rencana produk." }); }}
                  onRemove={() => { setImageAssetId(null); setImageUrl(null); setClearImage(true); }}
                />
                <StudioTabFooterNav hint="Langkah 1 dari 3 — lanjut pilih bahan & kemasan." nextLabel="Lanjut ke 2. Komposisi & Harga" onNext={() => handleSelectTab("lines")} />
              </>
            ) : null}
            {tab === "lines" ? (
              <>
                <PlanRecipeLinesTab
                  auth={auth} lines={scenForm.lines} itemMap={itemMap} categories={cats}
                  substitutionGroups={sgQ.data?.data ?? []} simulation={simData} disabled={isLaunched}
                  onRegisterItem={registerItem} onChangeLines={(next) => setScenForm((prev) => ({ ...prev, lines: next }))}
                  onOpenPriceDrawer={(lineIdx, itemId) => setPriceDrawer({ open: true, lineIdx, itemId })}
                />
                <StudioTabFooterNav prevLabel="1. Identitas & Target" onPrev={() => handleSelectTab("target")} nextLabel="Lanjut ke 3. Overhead & Fee Kanal" onNext={() => handleSelectTab("overhead")} />
              </>
            ) : null}
            {tab === "overhead" ? (
              <>
                <PlanOverheadChannelTab scenario={scenForm} simulation={simData} disabled={isLaunched} onScenarioChange={(p) => setScenForm((prev) => ({ ...prev, ...p }))} onApplySuggestedPrice={applySuggested} />
                <StudioTabFooterNav
                  prevLabel="2. Komposisi & Harga" onPrev={() => handleSelectTab("lines")}
                  nextLabel={isLaunched ? "Sudah Dirilis" : mode === "create" ? "Simpan Draft R&D" : canPromote ? "Luncurkan ke Katalog" : "Simpan Perubahan"}
                  nextTone={canPromote ? "success" : "primary"} nextDisabled={isLaunched || saveMut.isPending}
                  onNext={() => { if (canPromote && !isDirty) setPromoteOpen(true); else handleRequestSave(); }}
                />
              </>
            ) : null}
          </div>

          <aside style={asideStyle} className={`lg:sticky lg:self-start transition-[top] duration-200 ${asideTopCls} ${asideScrollCls}`}>
            <div ref={asideContentRef}>
              <StudioCanvasSidebar
                auth={auth} planName={planName} planCode={planCode} imageUrl={imageUrl} categoryLabel={catLabel} unitLabel={unitLabel}
                fulfillmentMode={scenForm.fulfillment_mode} estPrepMinutes={estPrepMinutes}
                scenario={scenForm} bepConfig={bepConfig} onChangeBepConfig={(p) => setBepConfig((prev) => ({ ...prev, ...p }))}
                simulation={simData} prevHppUnitLow={prevHppLow} isLoading={simLoading} error={simError}
                hasLines={validLineCount > 0} disabled={isLaunched}
                onRetry={() => setScenForm((p) => ({ ...p }))} onGoToTab={handleSelectTab} onApplySuggestedPrice={applySuggested}
              />
            </div>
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
              initialImageAssetId={clearImage ? null : imageAssetId} initialImageUrl={imageUrl}
              auth={auth} onClose={() => setPromoteOpen(false)}
              onPromoted={(res) => { setFeedback({ kind: "success", text: `Berhasil diluncurkan ke katalog aktif (resep ID: ${res.launched_recipe_id.slice(0, 8)}…).` }); void qc.invalidateQueries({ queryKey: ["tenant", "product-plans"] }); void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] }); }}
            />
          </>
        ) : null}

        <ConfirmDialog
          open={softGuardOpen} title="Simpan sebagai Draft R&D sekarang?"
          description={validLineCount === 0 ? "Tab Komposisi Bahan belum memiliki item. Anda tetap bisa menyimpan sebagai Draft kosong atau melengkapi bahan terlebih dahulu." : "Tab Overhead & Fee Kanal belum sempat Anda periksa. Tetap simpan Draft sekarang?"}
          confirmLabel={saveMut.isPending ? "Menyimpan..." : "Tetap Simpan Draft"}
          onCancel={() => { setSoftGuardOpen(false); handleSelectTab(validLineCount === 0 ? "lines" : "overhead"); }}
          onConfirm={() => saveMut.mutate()}
        />
        <ConfirmDialog open={delScenOpen} title={`Hapus skenario "${scenForm.name}"?`} description="Skenario lain pada rencana produk ini tetap aman." confirmLabel={delScenMut.isPending ? "Menghapus..." : "Hapus"} onCancel={() => setDelScenOpen(false)} onConfirm={() => delScenMut.mutate()} />
      </section>
    </CraftInspector>
  );
}
