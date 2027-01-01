"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  ErrorState,
  FeedbackBanner,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  RowActions,
  StatCard,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useInventoryPermissions } from "@/hooks/useInventoryPermissions";
import {
  cancelStockTransfer,
  fetchInventoryRefs,
  getStockTransfersSummary,
  listStockTransfers,
  shipStockTransfer,
  type StockTransferDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  formatCostOrLocked,
  formatQty,
  TRANSFER_STATUS_META,
  type FeedbackState,
} from "./inventory-labels";
import { TransferDetailDrawer } from "./TransferDetailDrawer";
import { TransferReceiveDrawer } from "./TransferReceiveDrawer";

type TransferRow = StockTransferDto & Record<string, unknown>;

export function StockTransfersTab() {
  const qc = useQueryClient();
  const router = useRouter();
  const accessToken = useTenantContextStore((s) => s.accessToken);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const perms = useInventoryPermissions({ token: accessToken ?? "", tenantId: activeTenantId ?? "" });

  const [detailTarget, setDetailTarget] = useState<StockTransferDto | null>(null);
  const [shipTarget, setShipTarget] = useState<StockTransferDto | null>(null);
  const [receiveTarget, setReceiveTarget] = useState<StockTransferDto | null>(null);
  const [cancelTarget, setCancelTarget] = useState<StockTransferDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: Boolean(activeTenantId),
  });

  const summaryQ = useQuery({
    queryKey: ["inventory", "transfers-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getStockTransfersSummary(outletIdParam),
    enabled: Boolean(activeTenantId),
  });

  const transfersQuery = useQuery({
    queryKey: ["inventory", "transfers", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => listStockTransfers({ page: 1, per_page: 100, outlet_id: outletIdParam }),
    enabled: Boolean(activeTenantId),
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["inventory"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots-summary"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
  };

  const shipMut = useMutation({
    mutationFn: (id: string) => shipStockTransfer(id),
    onSuccess: () => {
      setShipTarget(null);
      setFeedback({ kind: "success", text: "Lot berhasil dikirim dan berstatus Dalam Pengiriman." });
      invalidateAll();
    },
    onError: (err) => {
      setShipTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengirim transfer stok.",
      });
    },
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => cancelStockTransfer(id),
    onSuccess: (_res, _id) => {
      const wasInTransit = cancelTarget?.status === "IN_TRANSIT";
      setCancelTarget(null);
      setFeedback({
        kind: "success",
        text: wasInTransit
          ? "Transfer Dalam Pengiriman dibatalkan — stok lot asal telah dikembalikan (VOID_RESTORE)."
          : "Draf transfer berhasil dibatalkan.",
      });
      invalidateAll();
    },
    onError: (err) => {
      setCancelTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membatalkan transfer stok.",
      });
    },
  });

  const refs = refsQuery.data;
  const rows = (transfersQuery.data?.data ?? []) as TransferRow[];
  const summary = summaryQ.data?.data;
  const costVisible = summary?.cost_visible ?? rows[0]?.cost_visible ?? true;

  const filterChips = useMemo(() => {
    const draftCnt = rows.filter((r) => r.status === "DRAFT").length;
    const transitCnt = rows.filter((r) => r.status === "IN_TRANSIT").length;
    const recCnt = rows.filter((r) => r.status === "RECEIVED").length;
    const cancelCnt = rows.filter((r) => r.status === "CANCELLED").length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: rows.length, filterFn: () => true },
      ...(draftCnt > 0
        ? [{ id: "DRAFT", label_id: "Draf", label_en: "Draft", count: draftCnt, filterFn: (r: TransferRow) => r.status === "DRAFT" }]
        : []),
      ...(transitCnt > 0
        ? [{ id: "IN_TRANSIT", label_id: "Dalam Pengiriman", label_en: "In Transit", count: transitCnt, filterFn: (r: TransferRow) => r.status === "IN_TRANSIT" }]
        : []),
      ...(recCnt > 0
        ? [{ id: "RECEIVED", label_id: "Diterima", label_en: "Received", count: recCnt, filterFn: (r: TransferRow) => r.status === "RECEIVED" }]
        : []),
      ...(cancelCnt > 0
        ? [{ id: "CANCELLED", label_id: "Dibatalkan", label_en: "Cancelled", count: cancelCnt, filterFn: (r: TransferRow) => r.status === "CANCELLED" }]
        : []),
    ];
  }, [rows]);

  const columns: CraftTableProps<TransferRow>["columns"] = [
    {
      key: "transfer_code",
      label_id: "Kode & Item Transfer",
      label_en: "Transfer & Item",
      sortable: true,
      render: (_v, row) => {
        const first = row.items[0];
        const extra = Math.max(0, row.items.length - 1);
        return (
          <div className="flex items-center gap-3">
            <ItemThumbnail
              src={first?.image_url}
              alt={first?.item_name ?? row.transfer_code}
              itemType={first?.item_type}
              size="md"
            />
            <div className="min-w-0">
              <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.transfer_code}</p>
              <p className="truncate text-xs font-medium text-[var(--text)]">
                {first ? `${first.item_name}${extra > 0 ? ` +${extra} lot` : ""}` : "-"}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: "from_outlet_name",
      label_id: "Rute Outlet",
      label_en: "Route",
      render: (_v: unknown, row: TransferRow) => (
        <span className="text-xs font-medium">
          {row.from_outlet_name} → {row.to_outlet_name}
        </span>
      ),
    },
    {
      key: "status",
      label_id: "Status",
      label_en: "Status",
      sortable: true,
      filterType: "select",
      render: (val: unknown) => {
        const key = String(val);
        const meta = TRANSFER_STATUS_META[key] ?? { label: key, tone: "neutral" as const };
        return <StatusBadge label={meta.label} tone={meta.tone} dot />;
      },
    },
    {
      key: "items",
      label_id: "Qty Kirim / Terima",
      label_en: "Sent / Received",
      render: (_v: unknown, row: TransferRow) => {
        const first = row.items[0];
        if (!first) return <span className="text-xs text-[var(--text-muted)]">-</span>;
        return (
          <div className="space-y-0.5 font-mono text-xs tabular-nums">
            <p>
              Kirim {formatQty(first.qty_sent, first.base_unit_code)}
              {first.qty_received ? ` / Terima ${formatQty(first.qty_received, first.base_unit_code)}` : ""}
            </p>
            {first.expiry_date ? (
              <p className="text-[10px] text-[var(--text-muted)]">Exp diwariskan: {first.expiry_date}</p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "total_transfer_value",
      label_id: "Nilai Transfer",
      label_en: "Value",
      align: "right",
      sortable: true,
      render: (_v, row) =>
        row.cost_visible && row.total_transfer_value !== null && row.total_transfer_value !== undefined ? (
          <div className="flex items-center justify-end gap-1">
            <span className="font-mono text-xs font-bold tabular-nums">
              {formatIdr(row.total_transfer_value)}
            </span>
            <InfoTooltip
              align="right"
              title="Nilai Barang Transfer"
              content="Dihitung dari qty dikirim × biaya satuan asli lot asal. Harga satuan dan tanggal kedaluwarsa diwariskan utuh ke cabang tujuan."
            />
          </div>
        ) : (
          <span className="text-[11px] font-medium text-[var(--text-muted)]">
            {formatCostOrLocked(null, false, formatIdr)}
          </span>
        ),
    },
  ];

  const pendingCnt = (summary?.draft_count ?? 0) + (summary?.in_transit_count ?? 0);
  const totalTransferLabel = formatCostOrLocked(
    summary?.total_transfer_value,
    summary?.cost_visible ?? costVisible,
    formatIdr,
  );

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
            <StatCard label="Total Transfer" value={summary?.total_count ?? rows.length} tone="neutral" loading={summaryQ.isLoading} />
            <StatCard label="Nilai Transfer" value={totalTransferLabel} tone="primary" loading={summaryQ.isLoading} />
            <StatCard label="Draf / Dalam Jalan" value={pendingCnt} tone={pendingCnt > 0 ? "warning" : "success"} loading={summaryQ.isLoading} />
          </div>

          <ContextualGuideBanner
            storageKey="transfers-fefo"
            title="Panduan Transfer Antar-Outlet"
            summary="Memindahkan stok antar cabang tanpa mengubah biaya beli asli maupun tanggal kedaluwarsanya (aturan FEFO terjaga)."
            compact
            defaultOpen
            items={[
              { term: "Alur 3 Tahap", description: "Draf → Dalam Pengiriman (potong stok asal) → Diterima (lot baru di tujuan)." },
              { term: "Batalkan Transfer", description: "Membatalkan transfer Dalam Pengiriman otomatis mengembalikan stok ke lot asal." },
              { term: "Susut Perjalanan", description: "Selisih kurang saat terima otomatis dicatat sebagai Write-Off di lot tujuan." },
            ]}
          />
        </>
      }
    >
      {refsQuery.isError ? (
        <ErrorState message={refsQuery.error.message} onRetry={() => void refsQuery.refetch()} />
      ) : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {transfersQuery.isError ? (
        <ErrorState message={transfersQuery.error.message} onRetry={() => void transfersQuery.refetch()} />
      ) : null}

      <CraftTable<TransferRow>
        tableId="tenant-stock-transfers"
        tier="enterprise"
        language="id"
        data={rows}
        columns={columns}
        isLoading={transfersQuery.isLoading}
        searchPlaceholder="Cari kode transfer, outlet, atau nama bahan..."
        emptyMessage="Belum ada mutasi transfer antar-outlet."
        enableExport
        exportFilename="craftelist-stock-transfers"
        enableColumnToggle
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        filterChips={filterChips}
        onRowClick={(row) => setDetailTarget(row)}
        onRefresh={() => {
          void transfersQuery.refetch();
          void summaryQ.refetch();
        }}
        actions={(row) => (
          <RowActions
            onView={() => setDetailTarget(row)}
            viewLabel="Lihat detail transfer"
            onEdit={
              perms.canManageTransfer && row.status === "DRAFT"
                ? () => router.push(`/inventory/transfers/${row.id}/edit`)
                : undefined
            }
            editLabel="Edit draf transfer"
            onDelete={
              perms.canManageTransfer && (row.status === "DRAFT" || row.status === "IN_TRANSIT")
                ? () => setCancelTarget(row)
                : undefined
            }
            deleteLabel={
              row.status === "IN_TRANSIT"
                ? "Batalkan pengiriman & kembalikan stok"
                : "Batalkan draf transfer"
            }
            primaryAction={
              perms.canManageTransfer && row.status === "DRAFT" ? (
                <ActionButton
                  type="button"
                  disabled={shipMut.isPending}
                  onClick={() => setShipTarget(row)}
                  className="h-8 rounded-lg px-2.5 text-[11px]"
                >
                  Kirim
                </ActionButton>
              ) : perms.canManageTransfer && row.status === "IN_TRANSIT" ? (
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() => setReceiveTarget(row)}
                  className="h-8 rounded-lg px-2.5 text-[11px]"
                >
                  Terima
                </ActionButton>
              ) : null
            }
          />
        )}
      />

      <TransferDetailDrawer
        transfer={detailTarget}
        canManage={perms.canManageTransfer}
        onClose={() => setDetailTarget(null)}
        onRequestShip={(row) => setShipTarget(row)}
        onRequestReceive={(row) => setReceiveTarget(row)}
        onRequestCancel={(row) => setCancelTarget(row)}
      />

      <TransferReceiveDrawer
        transfer={receiveTarget}
        warehouses={refs?.warehouses ?? []}
        locations={refs?.locations ?? []}
        wasteReasons={refs?.wasteReasons ?? []}
        onClose={() => setReceiveTarget(null)}
        onSuccess={(msg) => setFeedback({ kind: "success", text: msg })}
      />

      <ConfirmDialog
        open={Boolean(shipTarget)}
        title="Kirim Transfer Lot Sekarang?"
        description={
          shipTarget
            ? `Stok pada ${shipTarget.items.length} lot di ${shipTarget.from_outlet_name} akan dipotong dan berstatus Dalam Pengiriman.`
            : ""
        }
        confirmLabel="Ya, Kirim Lot"
        loading={shipMut.isPending}
        onCancel={() => setShipTarget(null)}
        onConfirm={() => {
          if (shipTarget) shipMut.mutate(shipTarget.id);
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={
          cancelTarget?.status === "IN_TRANSIT"
            ? "Batalkan Pengiriman & Kembalikan Stok?"
            : "Batalkan Draf Transfer?"
        }
        description={
          cancelTarget?.status === "IN_TRANSIT"
            ? `Transfer ${cancelTarget.transfer_code} akan dibatalkan dan seluruh qty yang sedang dalam perjalanan akan dikembalikan ke lot asal (VOID_RESTORE).`
            : cancelTarget
              ? `Draf transfer ${cancelTarget.transfer_code} akan ditandai Dibatalkan.`
              : ""
        }
        confirmLabel="Ya, Batalkan"
        loading={cancelMut.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) cancelMut.mutate(cancelTarget.id);
        }}
      />
    </InventoryTabLayout>
  );
}
