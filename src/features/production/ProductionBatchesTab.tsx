"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import { listRecipes, type MasterRefItem } from "@/lib/f3-api";
import {
  cancelProductionBatch,
  checkProductionBatchStock,
  completeProductionBatch,
  createProductionBatch,
  listProductionBatches,
  startProductionBatch,
  type BatchStockCheckDto,
  type ProductionBatchDto,
} from "@/lib/f4-api";

const STATUS_TONE: Record<string, "neutral" | "info" | "success" | "danger" | "warning"> = {
  PLANNED: "neutral",
  IN_PROGRESS: "info",
  COMPLETED: "success",
  FAILED_WRITTEN_OFF: "danger",
  CANCELLED: "warning",
};

export function ProductionBatchesTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [outletId, setOutletId] = useState("");
  const [recipeId, setRecipeId] = useState("");
  const [mult, setMult] = useState("1");
  const [checkResult, setCheckResult] = useState<{ batchId: string; data: BatchStockCheckDto } | null>(null);
  const [completeTarget, setCompleteTarget] = useState<ProductionBatchDto | null>(null);
  const [actualYield, setActualYield] = useState("");
  const [wasteReasonId, setWasteReasonId] = useState("");
  const [outExpiry, setOutExpiry] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const batchesQ = useQuery({
    queryKey: ["tenant", "production-batches", auth.tenantId],
    queryFn: () => listProductionBatches(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/outlets?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const recipesQ = useQuery({
    queryKey: ["tenant", "recipes", auth.tenantId],
    queryFn: () => listRecipes(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const reasonsQ = useQuery({
    queryKey: ["tenant", "masters", "waste-reasons", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/waste-reasons?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ["tenant", "production-batches"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
  };

  const createMut = useMutation({
    mutationFn: () =>
      createProductionBatch(auth, {
        outlet_id: outletId || outletsQ.data?.data[0]?.id || "",
        recipe_id: recipeId || recipesQ.data?.data[0]?.id || "",
        multiplier: mult.trim() || "1",
      }),
    onSuccess: () => {
      setMsg("Batch produksi direncanakan (PLANNED).");
      refreshAll();
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal membuat batch."),
  });

  const startMut = useMutation({
    mutationFn: (id: string) => startProductionBatch(auth, id),
    onSuccess: () => { setMsg("Batch dimulai (IN_PROGRESS)."); refreshAll(); },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Transisi ditolak."),
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => cancelProductionBatch(auth, id),
    onSuccess: () => { setMsg("Batch dibatalkan (CANCELLED)."); refreshAll(); },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Transisi ditolak."),
  });

  const completeMut = useMutation({
    mutationFn: () =>
      completeProductionBatch(auth, completeTarget!.id, {
        actual_yield_qty: actualYield.trim(),
        waste_reason_id:
          Number(actualYield) === 0 ? (wasteReasonId || reasonsQ.data?.data[0]?.id || null) : null,
        output_expiry_date: outExpiry || null,
      }),
    onSuccess: (res) => {
      setCompleteTarget(null);
      setActualYield("");
      setOutExpiry("");
      setMsg(
        res.data.status === "FAILED_WRITTEN_OFF"
          ? "Batch gagal total dicatat ke waste_spoilage_expense (single-source)."
          : "Batch selesai (COMPLETED) dan lot hasil produksi diterbitkan.",
      );
      refreshAll();
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menyelesaikan batch."),
  });

  async function runCheckStock(batchId: string) {
    setMsg(null);
    try {
      const res = await checkProductionBatchStock(auth, batchId);
      setCheckResult({ batchId, data: res.data });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Gagal cek stok.");
    }
  }

  function submitCreate(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    createMut.mutate();
  }

  function submitComplete(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    completeMut.mutate();
  }

  const isZeroYield = actualYield.trim() !== "" && Number(actualYield) === 0;
  const allBatches = batchesQ.data?.data ?? [];
  const plannedCount = allBatches.filter((b) => b.status === "PLANNED").length;
  const completedCount = allBatches.filter((b) => b.status === "COMPLETED").length;
  const failedCount = allBatches.filter((b) => b.status === "FAILED_WRITTEN_OFF").length;
  const cancelledCount = allBatches.filter((b) => b.status === "CANCELLED").length;
  const totalWasteCost = allBatches.reduce((sum, b) => sum + Number(b.waste_spoilage_expense || 0), 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SurfaceCard className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Terjadwal (Planned)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[var(--text)] tabular-nums">{plannedCount}</p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Selesai (Completed)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">{completedCount}</p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Gagal / Dibatalkan</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">{failedCount + cancelledCount}</p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Total Beban Waste</p>
          <p className={`mt-1 font-mono text-2xl font-bold tabular-nums ${totalWasteCost > 0 ? "text-red-600" : "text-[var(--text)]"}`}>
            Rp {Math.round(totalWasteCost).toLocaleString("id-ID")}
          </p>
        </SurfaceCard>
      </div>

      <SurfaceCard className="space-y-3">
        <div>
          <h2 className="text-base font-bold">Rencanakan Batch Produksi Baru</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Pilih outlet, resep aktif, dan skala multiplier batch untuk menerbitkan jadwal produksi `PLANNED`.
          </p>
        </div>
        <form onSubmit={submitCreate} className="grid gap-3 md:grid-cols-4 md:items-end">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Outlet Tujuan</label>
            <select value={outletId || outletsQ.data?.data[0]?.id || ""} onChange={(e) => setOutletId(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm">
              {(outletsQ.data?.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Resep Aktif</label>
            <select value={recipeId || recipesQ.data?.data[0]?.id || ""} onChange={(e) => setRecipeId(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm">
              {(recipesQ.data?.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.name} (v{r.version})</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Multiplier (x)</label>
            <input value={mult} onChange={(e) => setMult(e.target.value)} placeholder="Contoh: 4" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm" />
          </div>
          <ActionButton type="submit" disabled={createMut.isPending} className="min-h-10">Buat Batch PLANNED</ActionButton>
        </form>
        {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}
      </SurfaceCard>

      {completeTarget ? (
        <SurfaceCard>
          <h3 className="text-sm font-semibold">Selesaikan Batch: {completeTarget.batch_code}</h3>
          <form onSubmit={submitComplete} className="mt-3 grid gap-3 md:grid-cols-4">
            <input value={actualYield} onChange={(e) => setActualYield(e.target.value)} placeholder="Actual Yield (0 = gagal total)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs" />
            {isZeroYield ? (
              <select value={wasteReasonId || reasonsQ.data?.data[0]?.id || ""} onChange={(e) => setWasteReasonId(e.target.value)} required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs">
                {(reasonsQ.data?.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            ) : (
              <input type="date" value={outExpiry} onChange={(e) => setOutExpiry(e.target.value)} aria-label="Expiry output" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs" />
            )}
            <ActionButton type="submit" disabled={completeMut.isPending}>
              {isZeroYield ? "Catat FAILED_WRITTEN_OFF" : "Selesaikan & Terbitkan Lot"}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={() => setCompleteTarget(null)}>Batal</ActionButton>
          </form>
        </SurfaceCard>
      ) : null}

      {checkResult ? (
        <SurfaceCard>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Hasil Cek Stok FEFO</h3>
            <StatusBadge label={checkResult.data.all_sufficient ? "SEMUA CUKUP" : "ADA KEKURANGAN"} tone={checkResult.data.all_sufficient ? "success" : "danger"} />
          </div>
          <div className="mt-2 space-y-1 text-xs">
            {checkResult.data.items.map((it) => (
              <div key={it.inventory_item_id} className="flex items-center justify-between rounded-lg bg-[var(--surface-elevated)] px-3 py-1.5">
                <span>{it.item_name}</span>
                <div className="flex items-center gap-3">
                  <span>Butuh: {it.required_qty} | Tersedia: {it.available_non_expired_qty}</span>
                  <StatusBadge label={it.status} tone={it.status === "CUKUP" ? "success" : "danger"} />
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      ) : null}

      {batchesQ.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {batchesQ.isError ? <ErrorState message={batchesQ.error.message} onRetry={() => void batchesQ.refetch()} /> : null}
      {!batchesQ.isLoading && !batchesQ.isError && (batchesQ.data?.data.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada batch produksi" description="Rencanakan batch pertama untuk mulai memanggang dan melacak COGS aktual." />
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {(batchesQ.data?.data ?? []).map((b) => (
          <SurfaceCard key={b.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{b.batch_code}</p>
                <p className="text-xs text-[var(--text-muted)]">Multiplier {b.multiplier}x · Expected {b.expected_yield_qty}</p>
              </div>
              <StatusBadge label={b.status} tone={STATUS_TONE[b.status] ?? "neutral"} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1 text-xs">
              <span>Actual Yield: <strong>{b.actual_yield_qty ?? "—"}</strong></span>
              <span>Material Cost: <MoneyText value={b.total_actual_material_cost} /></span>
              <span>Unit COGS: <MoneyText value={b.unit_direct_cogs} /></span>
              <span>Waste Expense: <MoneyText value={b.waste_spoilage_expense} /></span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {b.status === "PLANNED" ? (
                <>
                  <ActionButton variant="secondary" onClick={() => void runCheckStock(b.id)}>Cek Stok</ActionButton>
                  <ActionButton onClick={() => startMut.mutate(b.id)}>Mulai</ActionButton>
                  <ActionButton variant="danger" onClick={() => cancelMut.mutate(b.id)}>Batalkan</ActionButton>
                </>
              ) : null}
              {b.status === "IN_PROGRESS" ? (
                <>
                  <ActionButton onClick={() => { setCompleteTarget(b); setActualYield(b.expected_yield_qty); }}>Selesaikan</ActionButton>
                  <ActionButton variant="danger" onClick={() => cancelMut.mutate(b.id)}>Batalkan</ActionButton>
                </>
              ) : null}
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
