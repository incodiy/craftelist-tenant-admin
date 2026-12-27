"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSelect,
  ErrorState,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  fetchInventoryRefs,
  listStockTransfers,
  receiveStockTransfer,
  shipStockTransfer,
  type StockTransferDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  formatQty,
  sumDecimalStrings,
  TRANSFER_STATUS_META,
  type FeedbackState,
} from "./inventory-labels";
import { TransferDetailDrawer } from "./TransferDetailDrawer";

type TransferRow = StockTransferDto & Record<string, unknown>;

export function StockTransfersTab() {
  const qc = useQueryClient();
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  void activeRole;

  const [detailTarget, setDetailTarget] = useState<StockTransferDto | null>(null);
  const [shipTarget, setShipTarget] = useState<StockTransferDto | null>(null);
  const [receiveTarget, setReceiveTarget] = useState<StockTransferDto | null>(null);
  const [destLocId, setDestLocId] = useState("");
  const [itemQtys, setItemQtys] = useState<Record<string, string>>({});
  const [itemReasons, setItemReasons] = useState<Record<string, string>>({});
  const [confirmReceiveOpen, setConfirmReceiveOpen] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: Boolean(activeTenantId),
  });

  const transfersQuery = useQuery({
    queryKey: ["inventory", "transfers", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => listStockTransfers({ page: 1, per_page: 100, outlet_id: outletIdParam }),
    enabled: Boolean(activeTenantId),
  });

  const shipMut = useMutation({
    mutationFn: (id: string) => shipStockTransfer(id),
    onSuccess: () => {
      setShipTarget(null);
      setFeedback({ kind: "success", text: "Lot berhasil dikirim dan berstatus Dalam Pengiriman." });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
    },
    onError: (err) => {
      setShipTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengirim transfer stok.",
      });
    },
  });

  const receiveMut = useMutation({
    mutationFn: (target: StockTransferDto) =>
      receiveStockTransfer(target.id, {
        dest_storage_location_id: destLocId,
        items: target.items.map((it) => {
          const rec = itemQtys[it.id] ?? it.qty_sent;
          const isShort = Number(rec) < Number(it.qty_sent);
          return {
            transfer_item_id: it.id,
            qty_received: rec.trim(),
            waste_reason_id: isShort ? itemReasons[it.id] || null : null,
          };
        }),
      }),
    onSuccess: () => {
      setConfirmReceiveOpen(false);
      setReceiveTarget(null);
      setDestLocId("");
      setItemQtys({});
      setItemReasons({});
      setFeedback({ kind: "success", text: "Transfer lot berhasil diterima di outlet tujuan." });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
    },
    onError: (err) => {
      setConfirmReceiveOpen(false);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menerima transfer stok.",
      });
    },
  });

  const refs = refsQuery.data;
  const rows = (transfersQuery.data?.data ?? []) as TransferRow[];
  const destWarehouseIds = new Set(
    (refs?.warehouses ?? [])
      .filter((w) => !receiveTarget || w.outlet_id === receiveTarget.to_outlet_id)
      .map((w) => w.id),
  );
  const destLocations = (refs?.locations ?? []).filter(
    (loc) => !loc.warehouse_id || destWarehouseIds.has(loc.warehouse_id),
  );

  const filterChips = useMemo(() => {
    const draftCnt = rows.filter((r) => r.status === "DRAFT").length;
    const transitCnt = rows.filter((r) => r.status === "IN_TRANSIT").length;
    const recCnt = rows.filter((r) => r.status === "RECEIVED").length;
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
    ];
  }, [rows]);

  function openReceive(row: StockTransferDto) {
    const qtys: Record<string, string> = {};
    for (const it of row.items) qtys[it.id] = it.qty_sent;
    setReceiveTarget(row);
    setDestLocId("");
    setItemQtys(qtys);
    setItemReasons({});
    setFeedback(null);
  }

  function validateAndConfirmReceive() {
    if (!receiveTarget) return;
    if (!destLocId) {
      setFeedback({ kind: "error", text: "Lokasi simpan tujuan wajib dipilih." });
      return;
    }
    for (const it of receiveTarget.items) {
      const rec = Number(itemQtys[it.id] ?? it.qty_sent);
      if (Number.isNaN(rec) || rec < 0 || rec > Number(it.qty_sent)) {
        setFeedback({ kind: "error", text: `Qty diterima untuk ${it.lot_code} harus 0 s.d. ${it.qty_sent}.` });
        return;
      }
      if (rec < Number(it.qty_sent) && !itemReasons[it.id]) {
        setFeedback({ kind: "error", text: `Selisih kurang pada ${it.lot_code} wajib memilih alasan susut.` });
        return;
      }
    }
    setFeedback(null);
    setConfirmReceiveOpen(true);
  }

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
      render: (_v, row) => (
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
      ),
    },
  ];

  const transitCnt = rows.filter((r) => r.status === "IN_TRANSIT" || r.status === "DRAFT").length;
  const totalTransferVal = sumDecimalStrings(rows.map((r) => r.total_transfer_value));

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
            <StatCard label="Total Transfer" value={rows.length} tone="neutral" loading={transfersQuery.isLoading} />
            <StatCard label="Nilai Transfer" value={formatIdr(totalTransferVal)} tone="primary" loading={transfersQuery.isLoading} />
            <StatCard label="Draf / Dalam Jalan" value={transitCnt} tone={transitCnt > 0 ? "warning" : "success"} loading={transfersQuery.isLoading} />
          </div>

          <ContextualGuideBanner
            storageKey="transfers-fefo"
            title="Panduan Transfer Antar-Outlet"
            summary="Memindahkan stok antar cabang tanpa mengubah biaya beli asli maupun tanggal kedaluwarsanya (aturan FEFO terjaga)."
            compact
            defaultOpen
            items={[
              { term: "Alur 3 Tahap", description: "Draf → Dalam Pengiriman (potong stok asal) → Diterima (lot baru di tujuan)." },
              { term: "Susut Perjalanan", description: "Selisih kurang saat terima wajib disertai alasan waste." },
            ]}
          />
        </>
      }
    >
      {refsQuery.isError ? (
        <ErrorState message={refsQuery.error.message} onRetry={() => void refsQuery.refetch()} />
      ) : null}

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {receiveTarget ? (
        <SurfaceCard className="space-y-4 border-[var(--primary)]/40">
          <div className="text-sm font-bold text-[var(--text)]">
            Terima Transfer {receiveTarget.transfer_code} di {receiveTarget.to_outlet_name}
          </div>
          <CraftSelect
            id="trf-dest-loc"
            label="Lokasi Simpan Tujuan"
            value={destLocId}
            onChange={setDestLocId}
            placeholder="Pilih lokasi simpan di outlet tujuan..."
            className="max-w-sm"
            options={destLocations.map((loc) => ({ value: loc.id, label: loc.name }))}
          />
          <div className="space-y-2">
            {receiveTarget.items.map((it) => {
              const qtyVal = itemQtys[it.id] ?? it.qty_sent;
              const isShort = Number(qtyVal) < Number(it.qty_sent);
              return (
                <div
                  key={it.id}
                  className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 md:grid-cols-3 md:items-end"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-[var(--primary)]">{it.lot_code}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {it.item_name} · Dikirim: {formatQty(it.qty_sent, it.base_unit_code)}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor={`rec-${it.id}`} className="block text-xs font-semibold text-[var(--text)]">
                      Qty Diterima ({it.base_unit_code})
                    </label>
                    <input
                      id={`rec-${it.id}`}
                      type="number"
                      min="0"
                      max={it.qty_sent}
                      step="0.0001"
                      value={qtyVal}
                      onChange={(e) => setItemQtys((p) => ({ ...p, [it.id]: e.target.value }))}
                      className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
                    />
                  </div>
                  {isShort ? (
                    <CraftSelect
                      id={`rec-reason-${it.id}`}
                      label="Alasan Susut (Wajib)"
                      value={itemReasons[it.id] ?? ""}
                      onChange={(val) => setItemReasons((p) => ({ ...p, [it.id]: val }))}
                      placeholder="Pilih alasan..."
                      options={(refs?.wasteReasons ?? []).map((r) => ({ value: r.id, label: r.name }))}
                    />
                  ) : (
                    <span className="text-xs text-[var(--success-fg)]">Sesuai jumlah kirim</span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <ActionButton type="button" onClick={validateAndConfirmReceive} disabled={receiveMut.isPending}>
              Konfirmasi Penerimaan
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={() => setReceiveTarget(null)}>
              Batal
            </ActionButton>
          </div>
        </SurfaceCard>
      ) : null}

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
        onRefresh={() => void transfersQuery.refetch()}
        actions={(row) => (
          <RowActions
            onView={() => setDetailTarget(row)}
            viewLabel="Lihat detail transfer"
            primaryAction={
              row.status === "DRAFT" ? (
                <ActionButton
                  type="button"
                  disabled={shipMut.isPending}
                  onClick={() => setShipTarget(row)}
                  className="h-8 rounded-lg px-2.5 text-[11px]"
                >
                  Kirim
                </ActionButton>
              ) : row.status === "IN_TRANSIT" ? (
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() => openReceive(row)}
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
        onClose={() => setDetailTarget(null)}
        onRequestShip={(row) => setShipTarget(row)}
        onRequestReceive={(row) => openReceive(row)}
      />

      <ConfirmDialog
        open={Boolean(shipTarget)}
        title="Kirim Transfer Lot?"
        description={
          shipTarget
            ? `Transfer ${shipTarget.transfer_code} akan langsung mengurangi saldo lot di outlet asal.`
            : ""
        }
        confirmLabel="Ya, Kirim"
        loading={shipMut.isPending}
        onCancel={() => setShipTarget(null)}
        onConfirm={() => {
          if (shipTarget) shipMut.mutate(shipTarget.id);
        }}
      />

      <ConfirmDialog
        open={confirmReceiveOpen}
        title="Konfirmasi Terima Transfer?"
        description={
          receiveTarget
            ? `Lot baru akan dibuat di outlet tujuan untuk transfer ${receiveTarget.transfer_code}.`
            : ""
        }
        confirmLabel="Ya, Terima"
        loading={receiveMut.isPending}
        onCancel={() => setConfirmReceiveOpen(false)}
        onConfirm={() => {
          if (receiveTarget) receiveMut.mutate(receiveTarget);
        }}
      />
    </InventoryTabLayout>
  );
}
