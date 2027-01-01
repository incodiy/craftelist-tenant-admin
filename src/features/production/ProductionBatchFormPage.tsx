"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CraftSelect,
  EmptyState,
  ErrorState,
  InfoTooltip,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useProductionPermissions } from "@/hooks/useProductionPermissions";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import { formatIndoDateShort } from "@/lib/date-utils";
import { listRecipes, type MasterRefItem } from "@/lib/f3-api";
import {
  createProductionBatch,
  getProductionBatchDetail,
  getProductionRecipeContext,
  updateProductionBatch,
} from "@/lib/f4-production-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  ProductionBatchOptionalSections,
  type LinkedOrderDraft,
  type SubDraft,
} from "./ProductionBatchOptionalSections";
import { ProductionBatchSidebar } from "./ProductionBatchSidebar";
import {
  computeExpectedYieldPreview,
  formatCleanQty,
  getOrderStatusLabel,
  isValidPositiveDecimal,
  stripTrailingDecimalZeros,
} from "./production-utils";

export function ProductionBatchFormPage({ editBatchId }: { editBatchId?: string }) {
  const isEdit = Boolean(editBatchId);
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const hydratedEditRef = useRef(false);
  const prefillRef = useRef(false);

  const [outletId, setOutletId] = useState("");
  const [recipeId, setRecipeId] = useState("");
  const [multiplier, setMultiplier] = useState("1");
  const [notes, setNotes] = useState("");
  const [linkedRows, setLinkedRows] = useState<LinkedOrderDraft[]>([]);
  const [subRows, setSubRows] = useState<SubDraft[]>([]);
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useUnsavedChangesGuard(dirty);

  const auth = useMemo(
    () => (accessToken && activeTenantId ? { token: accessToken, tenantId: activeTenantId } : null),
    [accessToken, activeTenantId],
  );
  const perms = useProductionPermissions(auth ?? { token: "", tenantId: "" });

  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", auth?.tenantId],
    queryFn: () =>
      tenantRequest<MasterRefItem[]>("/outlets?page=1&per_page=100", { method: "GET" }, auth!),
    enabled: Boolean(auth),
  });
  const recipesQ = useQuery({
    queryKey: ["tenant", "recipes", auth?.tenantId],
    queryFn: () => listRecipes(auth!),
    enabled: Boolean(auth),
  });
  const catsQ = useQuery({
    queryKey: ["tenant", "masters", "categories", auth?.tenantId],
    queryFn: () =>
      tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth!),
    enabled: Boolean(auth),
  });
  const detailQ = useQuery({
    queryKey: ["tenant", "production-batch-detail", auth?.tenantId, editBatchId],
    queryFn: () => getProductionBatchDetail(auth!, editBatchId!),
    enabled: Boolean(auth && editBatchId),
  });
  const ctxQ = useQuery({
    queryKey: ["tenant", "production-recipe-context", auth?.tenantId, recipeId, outletId, editBatchId ?? "new"],
    queryFn: () => getProductionRecipeContext(auth!, recipeId, outletId, editBatchId),
    enabled: Boolean(auth && recipeId && outletId),
  });

  const activeRecipes = useMemo(
    () => (recipesQ.data?.data ?? []).filter((r) => r.is_active),
    [recipesQ.data],
  );

  // Hydrate form when editing an existing PLANNED batch.
  useEffect(() => {
    const d = detailQ.data?.data;
    if (!isEdit || !d || hydratedEditRef.current) return;
    hydratedEditRef.current = true;
    setOutletId(d.outlet_id);
    setRecipeId(d.recipe_id);
    setMultiplier(stripTrailingDecimalZeros(d.multiplier));
    setNotes(d.notes ?? "");
    setSubRows(
      d.substitutions.map((s, idx) => ({
        key: `sub-edit-${idx}`,
        group_or_sku: s.group_or_sku,
        replacement_item_id: s.replacement_item_id,
        replacement_label: `${s.replacement_item_name} (${s.replacement_sku})`,
      })),
    );
    setLinkedRows(
      d.linked_orders.map((lo) => ({
        key: `lo-edit-${lo.id}`,
        order_id: lo.order_id,
        order_item_id: lo.order_item_id,
        allocated_qty: stripTrailingDecimalZeros(lo.allocated_qty),
      })),
    );
    setDirty(false);
  }, [isEdit, detailQ.data]);

  // Pre-fill outlet & matching active recipe from query params (`useSearchParams`).
  useEffect(() => {
    if (isEdit || prefillRef.current) return;
    const qOutlet = searchParams.get("outlet_id")?.trim();
    const qItem = searchParams.get("item_id")?.trim();
    const outlets = outletsQ.data?.data ?? [];
    if (qOutlet && !outletId && outlets.some((o) => o.id === qOutlet)) {
      setOutletId(qOutlet);
    }
    if (qItem && !recipeId && activeRecipes.length > 0) {
      const matched = activeRecipes.find((r) => r.output_inventory_item_id === qItem);
      if (matched) {
        setRecipeId(matched.id);
        setMultiplier(stripTrailingDecimalZeros(matched.base_recipe_multiplier) || "1");
        prefillRef.current = true;
      }
    }
  }, [isEdit, searchParams, outletsQ.data, activeRecipes, outletId, recipeId]);

  const context = ctxQ.data?.data ?? null;
  const orderItemOptions = useMemo(
    () =>
      (context?.linkable_pos ?? []).map((p) => ({
        orderId: p.order_id,
        orderItemId: p.order_item_id,
        qty: stripTrailingDecimalZeros(p.remaining_qty),
        label: `${p.order_no} · ${p.variant_name} (sisa ${formatCleanQty(p.remaining_qty, 2)}) · ${getOrderStatusLabel(p.order_status)}${p.pickup_date ? ` · ${formatIndoDateShort(p.pickup_date)}` : ""}`,
      })),
    [context],
  );

  const selectedRecipe = activeRecipes.find((r) => r.id === recipeId) ?? null;
  const expectedYieldPreview = useMemo(() => {
    const bm = context?.base_recipe_multiplier ?? selectedRecipe?.base_recipe_multiplier;
    const by = context?.expected_yield_qty ?? selectedRecipe?.expected_yield_qty;
    if (!bm || !by) return null;
    return computeExpectedYieldPreview(bm, by, multiplier);
  }, [context, selectedRecipe, multiplier]);

  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(
    `${recipeId}:${subRows.length}:${linkedRows.length}:${ctxQ.isFetching}`,
  );

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!auth) throw new Error("Sesi tidak aktif. Silakan masuk kembali.");
      if (!outletId) throw new Error("Pilih outlet tujuan produksi.");
      if (!recipeId) throw new Error("Pilih resep aktif yang akan diproduksi.");
      if (!isValidPositiveDecimal(multiplier)) {
        throw new Error("Multiplier harus angka positif (> 0, maks. 4 desimal).");
      }
      const substitution_map: Record<string, string> = {};
      for (const s of subRows) {
        if (!s.group_or_sku && !s.replacement_item_id) continue;
        if (!s.group_or_sku || !s.replacement_item_id) {
          throw new Error("Lengkapi bahan asal dan bahan pengganti pada baris substitusi.");
        }
        substitution_map[s.group_or_sku] = s.replacement_item_id;
      }
      const linked_orders: { order_id: string; order_item_id: string; allocated_qty: string }[] = [];
      for (const lo of linkedRows) {
        if (!lo.order_item_id) continue;
        if (!isValidPositiveDecimal(lo.allocated_qty)) {
          throw new Error("Jumlah alokasi order tertaut harus lebih dari 0.");
        }
        linked_orders.push({
          order_id: lo.order_id,
          order_item_id: lo.order_item_id,
          allocated_qty: lo.allocated_qty.trim(),
        });
      }
      if (isEdit && editBatchId) {
        return updateProductionBatch(auth, editBatchId, {
          outlet_id: outletId,
          recipe_id: recipeId,
          multiplier: multiplier.trim(),
          linked_orders,
          substitution_map,
          notes: notes.trim() || null,
        });
      }
      return createProductionBatch(auth, {
        outlet_id: outletId,
        recipe_id: recipeId,
        multiplier: multiplier.trim(),
        linked_orders,
        substitution_map,
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: () => {
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ["tenant", "production-batches"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "production-batches-summary"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "production-batch-detail"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "material-shortages"] });
      router.push("/production?tab=batches");
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan batch produksi.");
    },
  });

  if (!auth) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan{" "}
          <Link href="/login" className="font-semibold text-[var(--primary)] underline">
            masuk terlebih dahulu
          </Link>{" "}
          untuk mengelola batch produksi.
        </p>
      </SurfaceCard>
    );
  }

  if (outletsQ.isLoading || recipesQ.isLoading || (isEdit && detailQ.isLoading)) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-12 w-72" />
        <SkeletonBlock className="h-72 w-full" />
      </div>
    );
  }

  if (isEdit && detailQ.isError) {
    return <ErrorState message={detailQ.error.message} onRetry={() => void detailQ.refetch()} />;
  }

  if (isEdit && detailQ.data?.data && detailQ.data.data.status !== "PLANNED") {
    return (
      <EmptyState
        title="Batch Tidak Dapat Diedit"
        description="Hanya batch berstatus Terjadwal (PLANNED) yang dapat diperbarui sebelum produksi dimulai."
        actionLabel="Kembali ke Daftar Batch"
        onAction={() => router.push("/production?tab=batches")}
      />
    );
  }

  if (!outletsQ.isError && (outletsQ.data?.data ?? []).length === 0) {
    return (
      <EmptyState
        title="Belum Ada Outlet Terdaftar"
        description="Buat minimal satu outlet terlebih dahulu sebelum menjadwalkan batch produksi."
        actionLabel="Buka Daftar Outlet"
        onAction={() => router.push("/outlets")}
      />
    );
  }

  if (!recipesQ.isError && activeRecipes.length === 0) {
    return (
      <EmptyState
        title="Belum Ada Resep Aktif"
        description="Buat dan aktifkan minimal satu resep/BOM agar dapur dapat menjadwalkan batch produksi."
        actionLabel="Buka Resep & BOM"
        onAction={() => router.push("/recipes")}
      />
    );
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    saveMut.mutate();
  };

  return (
    <div
      ref={scrollRef}
      className={isFullscreen ? "fixed inset-0 z-40 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : ""}
    >
      <form id="production-batch-form" onSubmit={handleSubmit} className="space-y-5">
        <CatalogStickyBar
          backHref="/production?tab=batches"
          backLabel="Kembali ke Produksi & Shortage"
          title={
            isEdit
              ? `Edit Batch ${detailQ.data?.data.batch_code ?? ""}`
              : "Jadwalkan Batch Produksi Baru"
          }
          subtitle="Tentukan outlet, resep aktif, skala multiplier (otomatis standar resep), substitusi M:N, dan tautan Pre-Order."
          badgeLabel={isEdit ? "Edit Draf" : "Terjadwal"}
          badgeTone="neutral"
          isDirty={dirty}
          isSaving={saveMut.isPending}
          canSave={perms.canManageProduction}
          saveLabel={isEdit ? "Simpan Perubahan" : "Jadwalkan Batch"}
          formId="production-batch-form"
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          scrollContainerRef={scrollRef}
        />

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div ref={leftRef} className="space-y-4">
            <SurfaceCard className="space-y-4">
              <h2 className="text-base font-bold text-[var(--text)]">Informasi Utama Batch</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {outletsQ.isError ? (
                  <ErrorState message={outletsQ.error.message} onRetry={() => void outletsQ.refetch()} />
                ) : (
                  <CraftSelect
                    id="batch-outlet"
                    label="Outlet Tujuan"
                    value={outletId}
                    onChange={(val) => {
                      setOutletId(val);
                      setLinkedRows([]);
                      setDirty(true);
                    }}
                    placeholder="Pilih outlet tujuan..."
                    searchable
                    options={(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
                  />
                )}
                {recipesQ.isError ? (
                  <ErrorState message={recipesQ.error.message} onRetry={() => void recipesQ.refetch()} />
                ) : (
                  <CraftSelect
                    id="batch-recipe"
                    label="Resep Aktif"
                    value={recipeId}
                    onChange={(val) => {
                      setRecipeId(val);
                      setSubRows([]);
                      setLinkedRows([]);
                      const chosen = activeRecipes.find((r) => r.id === val);
                      if (chosen) {
                        setMultiplier(stripTrailingDecimalZeros(chosen.base_recipe_multiplier) || "1");
                      }
                      setDirty(true);
                    }}
                    placeholder="Pilih resep aktif..."
                    searchable
                    options={activeRecipes.map((r) => ({
                      value: r.id,
                      label: `${r.name} (v${r.version} · std ${formatCleanQty(r.base_recipe_multiplier, 2)}×)`,
                    }))}
                  />
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="batch-multiplier" className="text-xs font-semibold text-[var(--text)]">
                      Skala Multiplier (×) <span className="text-[var(--danger-fg)]">*</span>
                    </label>
                    <InfoTooltip
                      title="Skala Multiplier Resep"
                      content="Otomatis terisi sesuai standar resep (mis. BCG-REG 4× = 5 box). Mengalikan langsung takaran bahan per 1× resep dasar (identik dengan pemotongan FEFO server)."
                    />
                  </div>
                  <FormattedNumberInput
                    id="batch-multiplier"
                    value={multiplier}
                    onValueChange={(raw) => {
                      setMultiplier(raw);
                      setDirty(true);
                    }}
                    allowDecimal
                    placeholder="Contoh: 4"
                    required
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="batch-notes" className="block text-xs font-semibold text-[var(--text)]">
                    Catatan Rencana (opsional)
                  </label>
                  <input
                    id="batch-notes"
                    type="text"
                    maxLength={1000}
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      setDirty(true);
                    }}
                    placeholder="Mis. Batch pagi shift 1 untuk etalase & PO"
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
                  />
                </div>
              </div>
              {ctxQ.isError ? (
                <ErrorState message={ctxQ.error.message} onRetry={() => void ctxQ.refetch()} />
              ) : null}
            </SurfaceCard>

            <ProductionBatchOptionalSections
              auth={auth}
              categories={catsQ.data?.data ?? []}
              hasRecipe={Boolean(recipeId)}
              hasOutlet={Boolean(outletId)}
              ingredients={context?.ingredients ?? []}
              subRows={subRows}
              onSubRowsChange={(next) => {
                setSubRows(next);
                setDirty(true);
              }}
              orderItemOptions={orderItemOptions}
              ordersLoading={ctxQ.isLoading}
              ordersError={ctxQ.isError ? ctxQ.error.message : null}
              onRetryOrders={() => void ctxQ.refetch()}
              linkedRows={linkedRows}
              onLinkedRowsChange={(next) => {
                setLinkedRows(next);
                setDirty(true);
              }}
              canViewCosts={perms.canViewCosts && (context?.cost_visible ?? true)}
            />
          </div>

          <aside
            ref={asideContentRef}
            style={asideStyle}
            className={`lg:sticky lg:top-20 lg:self-start ${asideScrollCls}`}
          >
            <ProductionBatchSidebar
              isEdit={isEdit}
              context={context}
              multiplier={multiplier}
              expectedYieldPreview={expectedYieldPreview}
              linkedCount={linkedRows.filter((l) => Boolean(l.order_item_id)).length}
              subRows={subRows}
              canViewCosts={perms.canViewCosts && (context?.cost_visible ?? true)}
              formError={formError}
              saving={saveMut.isPending}
            />
          </aside>
        </div>
      </form>
    </div>
  );
}
