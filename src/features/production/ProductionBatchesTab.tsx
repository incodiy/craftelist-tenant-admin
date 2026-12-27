"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  CheckCircle2,
  ConfirmDialog,
  ContextualGuideBanner,
  ErrorState,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  MoneyText,
  Play,
  RowActions,
  StatCard,
  StatusBadge,
  XCircle,
  type RowOverflowItem,
} from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import type { TenantAuthOptions } from "@/lib/api-client";
import { formatIndoDateShort } from "@/lib/date-utils";
import {
  cancelProductionBatch,
  listProductionBatches,
  startProductionBatch,
  type ProductionBatchDto,
} from "@/lib/f4-api";
import { InventoryTabLayout } from "@/features/inventory/InventoryTabLayout";
import { ProductionBatchDetailDrawer } from "./ProductionBatchDetailDrawer";
import { ProductionCompleteModal } from "./ProductionCompleteModal";
import {
  BATCH_STATUS_META,
  formatCleanQty,
} from "./production-utils";

type BatchRow = ProductionBatchDto & Record<string, unknown>;
type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function ProductionBatchesTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [completeTarget, setCompleteTarget] = useState<ProductionBatchDto | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ProductionBatchDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const batchesQ = useQuery({
    queryKey: ["tenant", "production-batches", auth.tenantId, activeOutletId ?? "all"],
    queryFn: () => listProductionBatches(auth, { outletId: outletIdParam }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ["tenant", "production-batches"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "production-batch-detail"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "production-batch-stock"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "material-shortages"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "finance-pnl"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "owner-cockpit"] });
  };

  const startMut = useMutation({
    mutationFn: (id: string) => startProductionBatch(auth, id),
    onSuccess: (res) => {
      setFeedback({ kind: "success", text: `Batch ${res.data.batch_code} dimulai.` });
      refreshAll();
    },
    onError: (err) => {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memulai batch produksi.",
      });
    },
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => cancelProductionBatch(auth, id),
    onSuccess: (res) => {
      setCancelTarget(null);
      setDetailId((prev) => (prev === res.data.id ? null : prev));
      setFeedback({ kind: "success", text: `Batch ${res.data.batch_code} dibatalkan.` });
      refreshAll();
    },
    onError: (err) => {
      setCancelTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Transisi pembatalan ditolak.",
      });
    },
  });

  const allBatches = batchesQ.data?.data ?? [];
  const plannedCount = allBatches.filter(
    (b) => b.status === "PLANNED" || b.status === "IN_PROGRESS",
  ).length;
  const completedCount = allBatches.filter((b) => b.status === "COMPLETED").length;
  const failedCount = allBatches.filter((b) => b.status === "FAILED_WRITTEN_OFF").length;
  const cancelledCount = allBatches.filter((b) => b.status === "CANCELLED").length;
  const totalWasteCost = allBatches.reduce(
    (sum, b) => sum + Number(b.waste_spoilage_expense || 0),
    0,
  );
  const totalMatCost = allBatches
    .filter((b) => b.status === "COMPLETED")
    .reduce((sum, b) => sum + Number(b.total_actual_material_cost || 0), 0);

  const filterChips = useMemo(
    () => [
      { id: "__all__", label_id: "Semua", label_en: "All", count: allBatches.length, filterFn: () => true },
      ...(plannedCount > 0
        ? [
            {
              id: "ACTIVE",
              label_id: "Aktif",
              label_en: "Active",
              count: plannedCount,
              filterFn: (r: BatchRow) => r.status === "PLANNED" || r.status === "IN_PROGRESS",
            },
          ]
        : []),
      ...(completedCount > 0
        ? [
            {
              id: "COMPLETED",
              label_id: "Selesai",
              label_en: "Completed",
              count: completedCount,
              filterFn: (r: BatchRow) => r.status === "COMPLETED",
            },
          ]
        : []),
      ...(failedCount > 0
        ? [
            {
              id: "FAILED_WRITTEN_OFF",
              label_id: "Gagal Total",
              label_en: "Failed",
              count: failedCount,
              filterFn: (r: BatchRow) => r.status === "FAILED_WRITTEN_OFF",
            },
          ]
        : []),
      ...(cancelledCount > 0
        ? [
            {
              id: "CANCELLED",
              label_id: "Dibatalkan",
              label_en: "Cancelled",
              count: cancelledCount,
              filterFn: (r: BatchRow) => r.status === "CANCELLED",
            },
          ]
        : []),
    ],
    [allBatches.length, plannedCount, completedCount, failedCount, cancelledCount],
  );

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
            <StatCard
              label="Total Batch"
              value={allBatches.length}
              subtitle={`${plannedCount} terjadwal / berjalan`}
              tone="neutral"
              loading={batchesQ.isLoading}
            />
            <StatCard
              label="Batch Selesai"
              value={completedCount}
              subtitle={`Total bahan: ${formatIdr(String(totalMatCost))}`}
              tone="success"
              loading={batchesQ.isLoading}
            />
            <StatCard
              label="Gagal Total (Waste)"
              value={failedCount}
              subtitle={`Beban waste: ${formatIdr(String(totalWasteCost))}`}
              tone={totalWasteCost > 0 ? "danger" : "neutral"}
              pulse={failedCount > 0}
              loading={batchesQ.isLoading}
            />
          </div>

          <ContextualGuideBanner
            storageKey="production-batches"
            title="Panduan Batch Produksi"
            summary="Mengelola produksi dapur dengan pemotongan stok bahan otomatis berdasarkan FEFO (First Expired, First Out) dan pencatatan Direct COGS Aktual."
            compact
            items={[
              {
                term: "Alur Status",
                description:
                  "Terjadwal → Sedang Jalan → Selesai (menerbitkan lot hasil) atau Gagal Total (hasil = 0).",
              },
              {
                term: "Actual Yield = 0",
                description:
                  "100% biaya bahan dibukukan satu kali ke Beban Waste produksi tanpa duplikasi write-off lot.",
              },
              {
                term: "Direct COGS vs HPP",
                description:
                  "Biaya di sini adalah pemakaian bahan FEFO aktual, bukan simulasi overhead & tenaga kerja.",
              },
            ]}
          />
        </>
      }
    >
      {feedback ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            feedback.kind === "success"
              ? "border-[var(--success)]/35 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"
              : "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] font-semibold underline opacity-80 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      ) : null}

      {batchesQ.isError ? (
        <ErrorState message={batchesQ.error.message} onRetry={() => void batchesQ.refetch()} />
      ) : null}

      <CraftTable<BatchRow>
        tableId="tenant-production-batches"
        tier="enterprise"
        language="id"
        data={allBatches as BatchRow[]}
        isLoading={batchesQ.isLoading}
        searchPlaceholder="Cari kode batch, resep, SKU, atau outlet..."
        emptyMessage="Belum ada batch produksi. Klik '+ Jadwalkan Batch' untuk memulai."
        enableExport
        exportFilename="craftelist-production-batches"
        enableColumnToggle
        filterChips={filterChips}
        onRefresh={() => refreshAll()}
        onRowClick={(row) => setDetailId(row.id)}
        columns={[
          {
            key: "batch_code",
            label_id: "Batch & Produk",
            label_en: "Batch & Product",
            sortable: true,
            render: (_v, row) => (
              <div className="flex items-center gap-2.5">
                <ItemThumbnail
                  src={row.image_url}
                  alt={row.output_item_name}
                  itemType="FINISHED_GOOD"
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.batch_code}</p>
                  <p className="truncate text-xs font-semibold text-[var(--text)]">
                    {row.output_item_name}
                  </p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">
                    {row.outlet_name} · {formatCleanQty(row.multiplier, 2)}×
                    {row.linked_order_count > 0 ? ` · ${row.linked_order_count} PO` : ""}
                  </p>
                </div>
              </div>
            ),
          },
          {
            key: "status",
            label_id: "Status",
            label_en: "Status",
            sortable: true,
            filterType: "select",
            render: (v, row) => {
              const meta = BATCH_STATUS_META[row.status];
              return (
                <div className="space-y-1">
                  <StatusBadge label={meta?.label ?? String(v)} tone={meta?.tone ?? "neutral"} dot />
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {formatIndoDateShort(row.completed_at ?? row.created_at)}
                  </p>
                </div>
              );
            },
          },
          {
            key: "actual_yield_qty",
            label_id: "Target / Aktual",
            label_en: "Yield",
            align: "right",
            render: (_v, row) => (
              <div className="text-right font-mono text-xs tabular-nums">
                <p className="font-semibold text-[var(--text)]">
                  {row.actual_yield_qty !== null && row.actual_yield_qty !== undefined
                    ? `${formatCleanQty(row.actual_yield_qty, 2)} ${row.base_unit_code}`
                    : "—"}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  Target {formatCleanQty(row.expected_yield_qty, 2)} {row.base_unit_code}
                </p>
              </div>
            ),
          },
          {
            key: "total_actual_material_cost",
            label_id: "Biaya & Lot",
            label_en: "Cost & Lot",
            align: "right",
            render: (_v, row) => (
              <div className="text-right">
                <div className="flex items-center justify-end gap-1">
                  <span className="font-mono text-xs font-semibold">
                    <MoneyText value={row.total_actual_material_cost} />
                  </span>
                  <InfoTooltip
                    title="Rincian Biaya Batch"
                    content={
                      row.status === "FAILED_WRITTEN_OFF"
                        ? `Beban waste single-source: ${formatIdr(row.waste_spoilage_expense)}${row.waste_reason_name ? ` (${row.waste_reason_name})` : ""}.`
                        : `Direct COGS Aktual/unit: ${formatIdr(row.unit_direct_cogs)}/${row.base_unit_code}.`
                    }
                  />
                </div>
                {row.output_lot_code ? (
                  <Link
                    href="/inventory?tab=lots"
                    onClick={(e) => e.stopPropagation()}
                    className="font-mono text-[10px] text-[var(--primary)] hover:underline"
                  >
                    {row.output_lot_code}
                  </Link>
                ) : Number(row.waste_spoilage_expense) > 0 ? (
                  <p className="text-[10px] font-medium text-[var(--danger-fg)]">
                    Waste {formatIdr(row.waste_spoilage_expense)}
                  </p>
                ) : (
                  <p className="text-[10px] text-[var(--text-muted)]">—</p>
                )}
              </div>
            ),
          },
        ]}
        actions={(row) => {
          const overflowItems: RowOverflowItem[] = [];
          if (row.status === "PLANNED") {
            overflowItems.push(
              {
                id: "start",
                label: "Mulai Produksi",
                icon: <Play className="h-3.5 w-3.5" />,
                disabled: startMut.isPending,
                onSelect: () => startMut.mutate(row.id),
              },
              {
                id: "cancel",
                label: "Batalkan Batch",
                icon: <XCircle className="h-3.5 w-3.5" />,
                danger: true,
                disabled: cancelMut.isPending,
                onSelect: () => setCancelTarget(row),
              },
            );
          } else if (row.status === "IN_PROGRESS") {
            overflowItems.push(
              {
                id: "complete",
                label: "Selesaikan Batch",
                icon: <CheckCircle2 className="h-3.5 w-3.5" />,
                onSelect: () => setCompleteTarget(row),
              },
              {
                id: "cancel",
                label: "Batalkan Batch",
                icon: <XCircle className="h-3.5 w-3.5" />,
                danger: true,
                disabled: cancelMut.isPending,
                onSelect: () => setCancelTarget(row),
              },
            );
          }
          return (
            <RowActions
              onView={() => setDetailId(row.id)}
              viewLabel={`Lihat detail ${row.batch_code}`}
              overflowItems={overflowItems}
            />
          );
        }}
      />

      <ProductionBatchDetailDrawer
        auth={auth}
        batchId={detailId}
        onClose={() => setDetailId(null)}
        onStart={(b) => startMut.mutate(b.id)}
        onComplete={(b) => {
          setDetailId(null);
          setCompleteTarget(b);
        }}
        onCancel={(b) => setCancelTarget(b)}
        mutating={startMut.isPending || cancelMut.isPending}
      />

      <ProductionCompleteModal
        auth={auth}
        batch={completeTarget}
        onClose={() => setCompleteTarget(null)}
        onCompleted={(res) => {
          setCompleteTarget(null);
          setFeedback({
            kind: "success",
            text:
              res.status === "FAILED_WRITTEN_OFF"
                ? `Batch ${res.batch_code} dicatat gagal total ke beban waste produksi (${formatIdr(res.waste_spoilage_expense)}).`
                : `Batch ${res.batch_code} selesai & lot ${res.output_lot_code ?? ""} diterbitkan.`,
          });
          refreshAll();
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan Batch Produksi?"
        description={
          cancelTarget
            ? `Batch ${cancelTarget.batch_code} (${cancelTarget.output_item_name}) akan dibatalkan. Tidak ada stok bahan yang dipotong.`
            : ""
        }
        confirmLabel="Ya, Batalkan"
        cancelLabel="Kembali"
        danger
        loading={cancelMut.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) cancelMut.mutate(cancelTarget.id);
        }}
      />
    </InventoryTabLayout>
  );
}
