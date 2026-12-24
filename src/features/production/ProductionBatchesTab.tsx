"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  MoneyText,
  StatCard,
  StatusBadge,
  SurfaceCard,
  type StatusTone,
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

type BatchRow = ProductionBatchDto & Record<string, unknown>;
type BatchKpiFilter = "all" | "planned" | "completed" | "failed";

const BATCH_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  PLANNED: { label: "Terjadwal", tone: "neutral" },
  IN_PROGRESS: { label: "Sedang Jalan", tone: "info" },
  COMPLETED: { label: "Selesai", tone: "success" },
  FAILED_WRITTEN_OFF: { label: "Gagal Total", tone: "danger" },
  CANCELLED: { label: "Dibatalkan", tone: "warning" },
};

export function ProductionBatchesTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [outletId, setOutletId] = useState("");
  const [recipeId, setRecipeId] = useState("");
  const [mult, setMult] = useState("1");
  const [kpiFilter, setKpiFilter] = useState<BatchKpiFilter>("all");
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
      setMsg("Batch produksi berhasil dijadwalkan.");
      refreshAll();
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal membuat batch."),
  });

  const startMut = useMutation({
    mutationFn: (id: string) => startProductionBatch(auth, id),
    onSuccess: () => { setMsg("Batch produksi dimulai."); refreshAll(); },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Transisi ditolak."),
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => cancelProductionBatch(auth, id),
    onSuccess: () => { setMsg("Batch produksi dibatalkan."); refreshAll(); },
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
          ? "Batch gagal total dicatat ke beban waste produksi."
          : "Batch selesai dan lot hasil produksi diterbitkan.",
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

  const isZeroYield = actualYield.trim() !== "" && Number(actualYield) === 0;
  const allBatches = batchesQ.data?.data ?? [];
  const plannedCount = allBatches.filter((b) => b.status === "PLANNED").length;
  const completedCount = allBatches.filter((b) => b.status === "COMPLETED").length;
  const failedCount = allBatches.filter((b) => b.status === "FAILED_WRITTEN_OFF" || b.status === "CANCELLED").length;
  const totalWasteCost = allBatches.reduce((sum, b) => sum + Number(b.waste_spoilage_expense || 0), 0);

  const filteredRows = useMemo(() => {
    const list =
      kpiFilter === "planned"
        ? allBatches.filter((b) => b.status === "PLANNED" || b.status === "IN_PROGRESS")
        : kpiFilter === "completed"
          ? allBatches.filter((b) => b.status === "COMPLETED")
          : kpiFilter === "failed"
            ? allBatches.filter((b) => b.status === "FAILED_WRITTEN_OFF" || b.status === "CANCELLED")
            : allBatches;
    return list as BatchRow[];
  }, [allBatches, kpiFilter]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Batch"
          value={allBatches.length}
          tone="neutral"
          loading={batchesQ.isLoading}
          active={kpiFilter === "all"}
          onClick={() => setKpiFilter("all")}
        />
        <StatCard
          label="Terjadwal / Berjalan"
          value={plannedCount}
          tone="info"
          loading={batchesQ.isLoading}
          progress={allBatches.length ? (plannedCount / allBatches.length) * 100 : 0}
          active={kpiFilter === "planned"}
          onClick={() => setKpiFilter((p) => (p === "planned" ? "all" : "planned"))}
        />
        <StatCard
          label="Selesai"
          value={completedCount}
          tone="success"
          loading={batchesQ.isLoading}
          progress={allBatches.length ? (completedCount / allBatches.length) * 100 : 0}
          active={kpiFilter === "completed"}
          onClick={() => setKpiFilter((p) => (p === "completed" ? "all" : "completed"))}
        />
        <StatCard
          label="Gagal / Dibatalkan"
          value={failedCount}
          subtitle={`Beban waste: Rp ${Math.round(totalWasteCost).toLocaleString("id-ID")}`}
          tone={totalWasteCost > 0 ? "danger" : "warning"}
          loading={batchesQ.isLoading}
          active={kpiFilter === "failed"}
          onClick={() => setKpiFilter((p) => (p === "failed" ? "all" : "failed"))}
        />
      </div>

      <SurfaceCard className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Rencanakan Batch Produksi Baru</h2>
          <p className="text-xs text-[var(--text-muted)]">Pilih outlet, resep aktif, dan skala multiplier untuk menjadwalkan batch.</p>
        </div>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setMsg(null);
            createMut.mutate();
          }}
          className="grid gap-3 md:grid-cols-4 md:items-end"
        >
          <CraftSelect
            id="prod-outlet"
            label="Outlet Tujuan"
            value={outletId || outletsQ.data?.data[0]?.id || ""}
            onChange={setOutletId}
            options={(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
          />
          <CraftSelect
            id="prod-recipe"
            label="Resep Aktif"
            value={recipeId || recipesQ.data?.data[0]?.id || ""}
            onChange={setRecipeId}
            options={(recipesQ.data?.data ?? []).map((r) => ({ value: r.id, label: `${r.name} (v${r.version})` }))}
          />
          <div className="space-y-1.5">
            <label htmlFor="prod-mult" className="block text-xs font-semibold text-[var(--text)]">Multiplier (x)</label>
            <input id="prod-mult" value={mult} onChange={(e) => setMult(e.target.value)} placeholder="Contoh: 4" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          </div>
          <ActionButton type="submit" disabled={createMut.isPending} className="min-h-10">+ Jadwalkan Batch</ActionButton>
        </form>
        {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}
      </SurfaceCard>

      {completeTarget ? (
        <SurfaceCard className="space-y-3 border-[var(--primary)]/35">
          <h3 className="text-sm font-bold">Selesaikan Batch: {completeTarget.batch_code}</h3>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setMsg(null);
              completeMut.mutate();
            }}
            className="grid gap-3 md:grid-cols-4 md:items-end"
          >
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text)]">Hasil Aktual (0 = gagal total)</label>
              <input value={actualYield} onChange={(e) => setActualYield(e.target.value)} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs" />
            </div>
            {isZeroYield ? (
              <CraftSelect
                id="prod-waste-reason"
                label="Alasan Gagal"
                value={wasteReasonId || reasonsQ.data?.data[0]?.id || ""}
                onChange={setWasteReasonId}
                options={(reasonsQ.data?.data ?? []).map((r) => ({ value: r.id, label: r.name }))}
              />
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Tanggal Kedaluwarsa</label>
                <input type="date" value={outExpiry} onChange={(e) => setOutExpiry(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs" />
              </div>
            )}
            <ActionButton type="submit" disabled={completeMut.isPending} className="min-h-10">
              {isZeroYield ? "Catat Gagal Total" : "Selesaikan Batch"}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={() => setCompleteTarget(null)} className="min-h-10">Batal</ActionButton>
          </form>
        </SurfaceCard>
      ) : null}

      {checkResult ? (
        <SurfaceCard className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Hasil Cek Stok FEFO</h3>
            <StatusBadge label={checkResult.data.all_sufficient ? "Semua Cukup" : "Ada Kekurangan"} tone={checkResult.data.all_sufficient ? "success" : "danger"} dot />
          </div>
          <div className="space-y-1 text-xs">
            {checkResult.data.items.map((it) => (
              <div key={it.inventory_item_id} className="flex items-center justify-between rounded-lg bg-[var(--surface-elevated)] px-3 py-1.5">
                <span>{it.item_name}</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums">Butuh: {it.required_qty} · Tersedia: {it.available_non_expired_qty}</span>
                  <StatusBadge label={it.status === "CUKUP" ? "Cukup" : "Kurang"} tone={it.status === "CUKUP" ? "success" : "danger"} dot />
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      ) : null}

      {batchesQ.isError ? <ErrorState message={batchesQ.error.message} onRetry={() => void batchesQ.refetch()} /> : null}

      <CraftTable<BatchRow>
        tableId="tenant-production-batches"
        tier="enterprise"
        language="id"
        data={filteredRows}
        isLoading={batchesQ.isLoading}
        searchPlaceholder="Cari kode batch atau status..."
        emptyMessage="Belum ada batch produksi."
        enableExport
        exportFilename="craftelist-production-batches"
        enableColumnToggle
        onRefresh={() => refreshAll()}
        columns={[
          {
            key: "batch_code",
            label_id: "Kode Batch",
            label_en: "Batch Code",
            sortable: true,
            render: (_v, row) => (
              <div>
                <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.batch_code}</p>
                <p className="text-[11px] text-[var(--text-muted)]">Skala {row.multiplier}x · Target {row.expected_yield_qty}</p>
              </div>
            ),
          },
          {
            key: "status",
            label_id: "Status",
            label_en: "Status",
            sortable: true,
            filterType: "select",
            render: (v) => {
              const key = String(v);
              const meta = BATCH_STATUS_META[key] ?? { label: key, tone: "neutral" as StatusTone };
              return <StatusBadge label={meta.label} tone={meta.tone} dot />;
            },
          },
          {
            key: "actual_yield_qty",
            label_id: "Hasil Aktual",
            label_en: "Actual Yield",
            align: "right",
            render: (v) => <span className="font-mono text-xs font-semibold tabular-nums">{v ? String(v) : "—"}</span>,
          },
          {
            key: "total_actual_material_cost",
            label_id: "Biaya Bahan",
            label_en: "Material Cost",
            align: "right",
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
          {
            key: "waste_spoilage_expense",
            label_id: "Beban Waste",
            label_en: "Waste",
            align: "right",
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
        ]}
        actions={(row) => (
          <div className="flex flex-nowrap items-center justify-end gap-1.5">
            {row.status === "PLANNED" ? (
              <>
                <button type="button" onClick={() => void runCheckStock(row.id)} className="h-8 rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold hover:bg-[var(--surface-elevated)]">Cek Stok</button>
                <button type="button" onClick={() => startMut.mutate(row.id)} className="h-8 rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-semibold text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]">Mulai</button>
                <button type="button" onClick={() => cancelMut.mutate(row.id)} className="h-8 rounded-lg border border-[var(--danger)]/30 px-2.5 text-[11px] font-semibold text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]">Batal</button>
              </>
            ) : null}
            {row.status === "IN_PROGRESS" ? (
              <>
                <button type="button" onClick={() => { setCompleteTarget(row); setActualYield(row.expected_yield_qty); }} className="h-8 rounded-lg bg-[var(--success)] px-2.5 text-[11px] font-semibold text-white hover:opacity-90">Selesaikan</button>
                <button type="button" onClick={() => cancelMut.mutate(row.id)} className="h-8 rounded-lg border border-[var(--danger)]/30 px-2.5 text-[11px] font-semibold text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]">Batal</button>
              </>
            ) : null}
          </div>
        )}
      />
    </div>
  );
}
