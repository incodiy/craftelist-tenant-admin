"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  CheckCircle2,
  ConfirmDialog,
  ErrorState,
  FeedbackBanner,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  MoneyText,
  Play,
  RowActions,
  SectionCard,
  StatusBadge,
  XCircle,
  type RowOverflowItem,
} from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import type { ProductionPermissionsState } from "@/hooks/useProductionPermissions";
import type { TenantAuthOptions } from "@/lib/api-client";
import { formatIndoDateShort } from "@/lib/date-utils";
import {
  cancelProductionBatch,
  deleteProductionBatch,
  listProductionBatches,
  startProductionBatch,
  type ProductionBatchDto,
  type ProductionBatchSummaryDto,
} from "@/lib/f4-production-api";
import { InventoryTabLayout } from "@/features/inventory/InventoryTabLayout";
import { ProductionBatchDetailDrawer } from "./ProductionBatchDetailDrawer";
import { ProductionBatchesSidebar } from "./ProductionBatchesSidebar";
import { ProductionCompleteModal } from "./ProductionCompleteModal";
import { BATCH_STATUS_META, formatCleanQty } from "./production-utils";

type BatchRow = ProductionBatchDto & Record<string, unknown>;
type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function ProductionBatchesTab({
  auth,
  perms,
  summary,
}: {
  auth: TenantAuthOptions;
  perms: ProductionPermissionsState;
  summary?: ProductionBatchSummaryDto;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [completeTarget, setCompleteTarget] = useState<ProductionBatchDto | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ProductionBatchDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductionBatchDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const batchesQ = useQuery({
    queryKey: [
      "tenant",
      "production-batches",
      auth.tenantId,
      activeOutletId ?? "all",
      page,
      pageSize,
      statusFilter,
      searchTerm,
    ],
    queryFn: () =>
      listProductionBatches(auth, {
        page,
        perPage: pageSize,
        outletId: outletIdParam,
        status: statusFilter || undefined,
        search: searchTerm || undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const refreshAll = () => {
    for (const k of [
      "production-batches",
      "production-batches-summary",
      "production-batch-detail",
      "production-batch-stock",
      "inventory-lots",
      "inventory-alerts",
      "material-shortages",
      "finance-pnl",
      "owner-cockpit",
    ]) {
      void qc.invalidateQueries({ queryKey: ["tenant", k] });
    }
  };

  const startMut = useMutation({
    mutationFn: (id: string) => startProductionBatch(auth, id),
    onSuccess: (res) => {
      setFeedback({ kind: "success", text: `Batch ${res.data.batch_code} dimulai.` });
      refreshAll();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memulai batch." });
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
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Pembatalan ditolak." });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteProductionBatch(auth, id),
    onSuccess: () => {
      const code = deleteTarget?.batch_code ?? "";
      setDeleteTarget(null);
      setDetailId(null);
      setFeedback({ kind: "success", text: `Batch dibatalkan ${code} berhasil dihapus.` });
      refreshAll();
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus batch." });
    },
  });

  const rows = batchesQ.data?.data ?? [];
  const totalItems = batchesQ.data?.meta?.total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const canViewCosts = perms.canViewCosts && (summary?.cost_visible ?? true);
  const canManage = perms.canManageProduction;

  const statusChips = useMemo(
    () => [
      { id: "", label: "Semua", count: summary?.total_batches ?? totalItems },
      { id: "PLANNED", label: "Terjadwal", count: summary?.planned_count ?? 0 },
      { id: "IN_PROGRESS", label: "Sedang Jalan", count: summary?.in_progress_count ?? 0 },
      { id: "COMPLETED", label: "Selesai", count: summary?.completed_count ?? 0 },
      { id: "FAILED_WRITTEN_OFF", label: "Gagal Total", count: summary?.failed_count ?? 0 },
      { id: "CANCELLED", label: "Dibatalkan", count: summary?.cancelled_count ?? 0 },
    ],
    [summary, totalItems],
  );

  return (
    <InventoryTabLayout
      sidebar={
        <ProductionBatchesSidebar
          summary={summary}
          totalBatches={summary?.total_batches ?? totalItems}
          activeCount={
            summary
              ? summary.planned_count + summary.in_progress_count
              : rows.filter((b) => b.status === "PLANNED" || b.status === "IN_PROGRESS").length
          }
          completedCount={summary?.completed_count ?? rows.filter((b) => b.status === "COMPLETED").length}
          failedCount={summary?.failed_count ?? rows.filter((b) => b.status === "FAILED_WRITTEN_OFF").length}
          canViewCosts={canViewCosts}
          loading={!summary && batchesQ.isLoading}
        />
      }
    >
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {batchesQ.isError ? (
        <ErrorState message={batchesQ.error.message} onRetry={() => void batchesQ.refetch()} />
      ) : null}

      <SectionCard
        title="Daftar Batch Produksi Dapur"
        subtitle="Filter status, cari kode batch/SKU, edit draf terjadwal, serta pantau mutasi FEFO."
        aside={<StatusBadge label={`${totalItems} Batch`} tone="neutral" />}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          {statusChips.map((chip) => {
            const active = statusFilter === chip.id;
            return (
              <button
                key={chip.id || "all"}
                type="button"
                onClick={() => {
                  setStatusFilter(chip.id);
                  setPage(1);
                }}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
                }`}
              >
                <span>{chip.label}</span>
                <span className="font-mono text-[10px] opacity-80">{chip.count}</span>
              </button>
            );
          })}
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode batch, resep, atau SKU..."
            aria-label="Cari batch produksi"
            className="ml-auto min-h-9 w-full max-w-xs rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/25"
          />
        </div>

        <CraftTable<BatchRow>
          tableId="tenant-production-batches"
          tier="enterprise"
          language="id"
          data={rows as BatchRow[]}
          isLoading={batchesQ.isLoading}
          hideToolbar
          enableFilterChips={false}
          enableSavedViews={false}
          emptyMessage="Tidak ada batch produksi yang cocok. Klik '+ Jadwalkan Batch' untuk memulai."
          enableExport
          exportFilename="craftelist-production-batches"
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
                  <ItemThumbnail src={row.image_url} alt={row.output_item_name} itemType="FINISHED_GOOD" size="sm" />
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.batch_code}</p>
                    <p className="truncate text-xs font-semibold text-[var(--text)]">{row.output_item_name}</p>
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
                    {row.actual_yield_qty != null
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
                  {row.cost_visible && perms.canViewCosts && row.total_actual_material_cost != null ? (
                    <div className="flex items-center justify-end gap-1">
                      <span className="font-mono text-xs font-semibold">
                        <MoneyText value={row.total_actual_material_cost} />
                      </span>
                      <InfoTooltip
                        title="Rincian Biaya Batch"
                        content={
                          row.status === "FAILED_WRITTEN_OFF"
                            ? `Beban waste single-source: ${formatIdr(row.waste_spoilage_expense ?? "0")}${row.waste_reason_name ? ` (${row.waste_reason_name})` : ""}.`
                            : `Direct COGS lot/unit: ${formatIdr(row.unit_direct_cogs ?? "0")}/${row.base_unit_code}.${Number(row.modifier_material_cost ?? 0) > 0 ? ` Modifier PO terpisah: ${formatIdr(row.modifier_material_cost ?? "0")}.` : ""}`
                        }
                      />
                    </div>
                  ) : (
                    <span className="text-[11px] italic text-[var(--text-muted)]">Terkunci (RBAC)</span>
                  )}
                  {row.output_lot_code ? (
                    <Link
                      href={`/inventory?tab=lots&search=${encodeURIComponent(row.output_lot_code)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-mono text-[10px] text-[var(--primary)] hover:underline"
                    >
                      {row.output_lot_code}
                    </Link>
                  ) : row.cost_visible && perms.canViewCosts && Number(row.waste_spoilage_expense ?? 0) > 0 ? (
                    <p className="text-[10px] font-medium text-[var(--danger-fg)]">
                      Waste {formatIdr(row.waste_spoilage_expense ?? "0")}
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
            if (canManage && row.status === "PLANNED") {
              overflowItems.push(
                { id: "start", label: "Mulai Produksi", icon: <Play className="h-3.5 w-3.5" />, disabled: startMut.isPending, onSelect: () => startMut.mutate(row.id) },
                { id: "cancel", label: "Batalkan Batch", icon: <XCircle className="h-3.5 w-3.5" />, danger: true, disabled: cancelMut.isPending, onSelect: () => setCancelTarget(row) },
              );
            } else if (canManage && row.status === "IN_PROGRESS") {
              overflowItems.push(
                { id: "complete", label: "Selesaikan Batch", icon: <CheckCircle2 className="h-3.5 w-3.5" />, onSelect: () => setCompleteTarget(row) },
                { id: "cancel", label: "Batalkan Batch", icon: <XCircle className="h-3.5 w-3.5" />, danger: true, disabled: cancelMut.isPending, onSelect: () => setCancelTarget(row) },
              );
            }
            return (
              <RowActions
                onView={() => setDetailId(row.id)}
                viewLabel={`Lihat detail ${row.batch_code}`}
                onEdit={canManage && row.status === "PLANNED" ? () => router.push(`/production/batches/${row.id}/edit`) : undefined}
                editLabel={`Edit batch ${row.batch_code}`}
                onDelete={canManage && row.status === "CANCELLED" ? () => setDeleteTarget(row) : undefined}
                deleteLabel={`Hapus batch ${row.batch_code}`}
                overflowItems={overflowItems}
              />
            );
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/60 pt-3 text-xs text-[var(--text-muted)]">
          <span>
            Halaman <strong className="font-mono text-[var(--text)]">{page}</strong> dari{" "}
            <strong className="font-mono text-[var(--text)]">{totalPages}</strong> ({totalItems} batch)
          </span>
          <div className="flex items-center gap-2">
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              aria-label="Baris per halaman"
              className="min-h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text)]"
            >
              {[10, 20, 50].map((n) => (<option key={n} value={n}>{n} / hal</option>))}
            </select>
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="min-h-8 rounded-lg border border-[var(--border)] px-3 font-semibold text-[var(--text)] disabled:opacity-40">← Prev</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="min-h-8 rounded-lg border border-[var(--border)] px-3 font-semibold text-[var(--text)] disabled:opacity-40">Next →</button>
          </div>
        </div>
      </SectionCard>

      <ProductionBatchDetailDrawer
        auth={auth}
        perms={perms}
        batchId={detailId}
        onClose={() => setDetailId(null)}
        onStart={(b) => startMut.mutate(b.id)}
        onComplete={(b) => { setDetailId(null); setCompleteTarget(b); }}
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
                ? `Batch ${res.batch_code} dicatat gagal total ke beban waste produksi${res.waste_spoilage_expense ? ` (${formatIdr(res.waste_spoilage_expense)})` : ""}.`
                : `Batch ${res.batch_code} selesai & lot ${res.output_lot_code ?? ""} diterbitkan.`,
          });
          refreshAll();
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan Batch Produksi?"
        description={cancelTarget ? `Batch ${cancelTarget.batch_code} (${cancelTarget.output_item_name}) akan dibatalkan. Tidak ada stok bahan yang dipotong.` : ""}
        confirmLabel="Ya, Batalkan"
        cancelLabel="Kembali"
        danger
        loading={cancelMut.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => { if (cancelTarget) cancelMut.mutate(cancelTarget.id); }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Batch Dibatalkan?"
        description={deleteTarget ? `Batch ${deleteTarget.batch_code} akan dihapus secara lunak (soft-delete) dari daftar aktif.` : ""}
        confirmLabel="Ya, Hapus"
        cancelLabel="Kembali"
        danger
        loading={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => { if (deleteTarget) deleteMut.mutate(deleteTarget.id); }}
      />
    </InventoryTabLayout>
  );
}
