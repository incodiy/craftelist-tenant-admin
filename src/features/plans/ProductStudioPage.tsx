"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CraftInspector } from "@craftelist/ui";
import {
  ActionButton,
  ArrowLeft,
  ConfirmDialog,
  CraftSlidingTabs,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  Plus,
  Save,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { listInventoryItems, type MasterRefItem } from "@/lib/f3-api";
import {
  clonePlanScenario,
  createProductPlan,
  deletePlanScenario,
  getProductPlan,
  listSubstitutionGroups,
  simulateProductPlan,
  updatePlanScenario,
  updateProductPlan,
  type PlanSimulationOutputDto,
} from "@/lib/product-studio-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { IngredientPriceDrawer } from "./IngredientPriceDrawer";
import {
  defaultScenarioForm,
  formLinesToPayload,
  formToScenarioPatch,
  formToSimulatePayload,
  PLAN_STATUS_META,
  scenarioToForm,
  type PlanScenarioFormState,
} from "./plan-helpers";
import { PlanCockpitSidebar } from "./PlanCockpitSidebar";
import { PlanCompareDrawer } from "./PlanCompareDrawer";
import { PlanOverheadChannelTab } from "./PlanOverheadChannelTab";
import { PlanPromoteModal } from "./PlanPromoteModal";
import { PlanRecipeLinesTab } from "./PlanRecipeLinesTab";
import { PlanTargetTab } from "./PlanTargetTab";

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
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = useMemo(
    () => ({ token: accessToken, tenantId: activeTenantId }),
    [accessToken, activeTenantId],
  );
  const isOwner = !activeRole || activeRole.toUpperCase() === "OWNER";

  const [tab, setTab] = useState("target");
  const [planCode, setPlanCode] = useState("");
  const [planName, setPlanName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [outputUnitId, setOutputUnitId] = useState("");
  const [estPrepMinutes, setEstPrepMinutes] = useState("0");
  const [planNotes, setPlanNotes] = useState("");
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

  const [simData, setSimData] = useState<PlanSimulationOutputDto | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<Error | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const planQ = useQuery({
    queryKey: ["tenant", "product-plan-detail", activeTenantId, planId],
    queryFn: () => getProductPlan(auth, planId!),
    enabled: mode === "edit" && Boolean(planId && accessToken && activeTenantId && isOwner),
  });
  const catsQ = useQuery({
    queryKey: ["tenant", "masters", "categories", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId && isOwner),
  });
  const unitsQ = useQuery({
    queryKey: ["tenant", "masters", "units", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/units?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId && isOwner),
  });
  const itemsQ = useQuery({
    queryKey: ["tenant", "inventory-items", activeTenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(accessToken && activeTenantId && isOwner),
  });
  const sgQ = useQuery({
    queryKey: ["tenant", "substitution-groups", activeTenantId],
    queryFn: () => listSubstitutionGroups(auth),
    enabled: Boolean(accessToken && activeTenantId && isOwner),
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
    setPlanName(plan.name);
    setCategoryId(plan.category_id);
    setOutputUnitId(plan.output_unit_id);
    setEstPrepMinutes(String(plan.estimated_prep_minutes ?? 0));
    setPlanNotes(plan.notes ?? "");
    setActiveScenId(chosen.id);
    setScenForm(scenarioToForm(chosen));
    setHydratedKey(nextKey);
  }, [plan, activeScenId, hydratedKey]);

  const validLineCount = formLinesToPayload(scenForm.lines).length;

  useEffect(() => {
    if (!accessToken || !activeTenantId || !isOwner || validLineCount === 0) {
      setSimData(null);
      setSimError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setSimLoading(true);
      setSimError(null);
      simulateProductPlan(auth, formToSimulatePayload(planCode, scenForm), ctrl.signal)
        .then((res) => {
          if (!ctrl.signal.aborted) {
            setSimData(res.data);
            setSimLoading(false);
          }
        })
        .catch((err) => {
          if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
          setSimError(err instanceof Error ? err : new Error("Gagal menghitung simulasi."));
          setSimLoading(false);
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [auth, accessToken, activeTenantId, isOwner, planCode, scenForm, validLineCount]);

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
      if (res.kind === "created") {
        router.push(`/catalog/plans/${res.data.id}`);
      } else {
        setFeedback({ kind: "success", text: "Rencana & skenario berhasil disimpan." });
      }
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan rencana." });
    },
  });

  const cloneScenMut = useMutation({
    mutationFn: () =>
      clonePlanScenario(auth, planId!, activeScenId, `${scenForm.name.slice(0, 65)} (Varian)`),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] });
      const newest = res.data.scenarios[res.data.scenarios.length - 1];
      if (newest) {
        setActiveScenId(newest.id);
        setScenForm(scenarioToForm(newest));
        setHydratedKey("");
      }
      setFeedback({ kind: "success", text: "Skenario baru berhasil dikloning." });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mengkloning skenario." }),
  });

  const delScenMut = useMutation({
    mutationFn: () => deletePlanScenario(auth, planId!, activeScenId),
    onSuccess: () => {
      setDelScenOpen(false);
      setActiveScenId("");
      setHydratedKey("");
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] });
      setFeedback({ kind: "success", text: "Skenario dihapus." });
    },
    onError: (err) => {
      setDelScenOpen(false);
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus skenario." });
    },
  });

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

  return (
    <CraftInspector accentColor="var(--primary)" showBadges>
      <section className="space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <Link href="/catalog/plans" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Kembali ke Daftar Rencana Produk
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">
                {mode === "create" ? "Product Studio Baru" : plan?.name ?? "Product Studio"}
              </h1>
              <StatusBadge label={statusMeta.label} tone={statusMeta.tone} dot />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
              <ActionButton
                type="button"
                variant="secondary"
                disabled={validLineCount === 0}
                onClick={() => setPromoteOpen(true)}
                className="min-h-10 border-[var(--success)]/50 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"
              >
                Luncurkan ke Katalog
              </ActionButton>
            ) : null}
          </div>
        </header>

        <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
        {catsQ.isError ? <ErrorState message={catsQ.error.message} onRetry={() => void catsQ.refetch()} /> : null}
        {unitsQ.isError ? <ErrorState message={unitsQ.error.message} onRetry={() => void unitsQ.refetch()} /> : null}
        {itemsQ.isError ? <ErrorState message={itemsQ.error.message} onRetry={() => void itemsQ.refetch()} /> : null}

        {mode === "edit" && plan ? (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
            {plan.scenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => { setActiveScenId(sc.id); setScenForm(scenarioToForm(sc)); setHydratedKey(`${plan.id}:${sc.id}:${plan.updated_at}`); }}
                className={`min-h-9 rounded-xl px-3 text-xs font-semibold transition ${
                  sc.id === activeScenId
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--primary)]/40"
                }`}
              >
                {sc.name}
              </button>
            ))}
            {!isLaunched ? (
              <>
                <button
                  type="button"
                  disabled={cloneScenMut.isPending}
                  onClick={() => cloneScenMut.mutate()}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-dashed border-[var(--border)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Kloning Skenario
                </button>
                {plan.scenarios.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setDelScenOpen(true)}
                    aria-label="Hapus skenario aktif"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--danger)]/35 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-4">
            <CraftSlidingTabs
              activeId={tab}
              onChange={setTab}
              tabs={[
                { id: "target", label: "Target & Skala" },
                { id: "lines", label: `Komposisi & Harga (${scenForm.lines.length})` },
                { id: "overhead", label: "Overhead & Fee Kanal" },
              ]}
            />

            {tab === "target" ? (
              <PlanTargetTab
                planCode={planCode}
                planName={planName}
                categoryId={categoryId}
                outputUnitId={outputUnitId}
                estPrepMinutes={estPrepMinutes}
                planNotes={planNotes}
                categories={catsQ.data?.data ?? []}
                units={unitsQ.data?.data ?? []}
                scenario={scenForm}
                disabled={isLaunched}
                onPlanChange={(p) => {
                  if (p.code !== undefined) setPlanCode(p.code);
                  if (p.name !== undefined) setPlanName(p.name);
                  if (p.categoryId !== undefined) setCategoryId(p.categoryId);
                  if (p.outputUnitId !== undefined) setOutputUnitId(p.outputUnitId);
                  if (p.estPrepMinutes !== undefined) setEstPrepMinutes(p.estPrepMinutes);
                  if (p.notes !== undefined) setPlanNotes(p.notes);
                }}
                onScenarioChange={(p) => setScenForm((prev) => ({ ...prev, ...p }))}
              />
            ) : null}

            {tab === "lines" ? (
              <PlanRecipeLinesTab
                lines={scenForm.lines}
                items={itemsQ.data?.data ?? []}
                substitutionGroups={sgQ.data?.data ?? []}
                simulation={simData}
                disabled={isLaunched}
                onChangeLines={(next) => setScenForm((prev) => ({ ...prev, lines: next }))}
                onOpenPriceDrawer={(lineIdx, itemId) => setPriceDrawer({ open: true, lineIdx, itemId })}
              />
            ) : null}

            {tab === "overhead" ? (
              <PlanOverheadChannelTab
                scenario={scenForm}
                simulation={simData}
                disabled={isLaunched}
                onScenarioChange={(p) => setScenForm((prev) => ({ ...prev, ...p }))}
              />
            ) : null}
          </div>

          <aside className="lg:sticky lg:top-20 lg:self-start">
            <PlanCockpitSidebar
              simulation={simData}
              isLoading={simLoading}
              error={simError}
              hasLines={validLineCount > 0}
              onRetry={() => setScenForm((p) => ({ ...p }))}
            />
          </aside>
        </div>

        <IngredientPriceDrawer
          open={priceDrawer.open}
          itemId={priceDrawer.itemId}
          auth={auth}
          onClose={() => setPriceDrawer({ open: false, lineIdx: -1, itemId: null })}
          onSelectQuote={(q) =>
            setScenForm((prev) => ({
              ...prev,
              lines: prev.lines.map((l, i) =>
                i === priceDrawer.lineIdx ? { ...l, selected_supplier_price_id: q.id, override_unit_cost: "" } : l,
              ),
            }))
          }
          onSwapItem={(newId, quoteId) =>
            setScenForm((prev) => ({
              ...prev,
              lines: prev.lines.map((l, i) =>
                i === priceDrawer.lineIdx
                  ? { ...l, inventory_item_id: newId, selected_supplier_price_id: quoteId ?? "", override_unit_cost: "" }
                  : l,
              ),
            }))
          }
          onUseReference={() =>
            setScenForm((prev) => ({
              ...prev,
              lines: prev.lines.map((l, i) =>
                i === priceDrawer.lineIdx ? { ...l, selected_supplier_price_id: "", override_unit_cost: "" } : l,
              ),
            }))
          }
        />

        {plan ? (
          <>
            <PlanCompareDrawer open={compareOpen} planCode={planCode} scenarios={plan.scenarios} auth={auth} onClose={() => setCompareOpen(false)} />
            <PlanPromoteModal
              open={promoteOpen}
              planId={plan.id}
              planName={plan.name}
              scenarioId={activeScenId}
              scenarioName={scenForm.name}
              suggestedPrice={scenForm.selling_price_low !== "0" ? scenForm.selling_price_low : simData?.benchmark_price_unit ?? "0"}
              auth={auth}
              onClose={() => setPromoteOpen(false)}
              onPromoted={(res) => {
                setFeedback({ kind: "success", text: `Berhasil diluncurkan ke katalog aktif (resep ID: ${res.launched_recipe_id.slice(0, 8)}…).` });
                void qc.invalidateQueries({ queryKey: ["tenant", "product-plans"] });
                void qc.invalidateQueries({ queryKey: ["tenant", "product-plan-detail"] });
              }}
            />
          </>
        ) : null}

        <ConfirmDialog
          open={delScenOpen}
          title={`Hapus skenario "${scenForm.name}"?`}
          description="Skenario lain pada rencana produk ini tetap aman."
          confirmLabel={delScenMut.isPending ? "Menghapus..." : "Hapus"}
          onCancel={() => setDelScenOpen(false)}
          onConfirm={() => delScenMut.mutate()}
        />
      </section>
    </CraftInspector>
  );
}
