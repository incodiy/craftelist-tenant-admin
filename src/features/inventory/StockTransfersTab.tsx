"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  ErrorState,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  fetchInventoryRefs,
  listStockTransfers,
  receiveStockTransfer,
  shipStockTransfer,
  type StockTransferDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { TRANSFER_STATUS_META, type FeedbackState } from "./inventory-labels";

type TransferRow = StockTransferDto & Record<string, unknown>;

export function StockTransfersTab() {
  const qc = useQueryClient();
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const canCreate = activeRole === "OWNER" || activeRole === "ADMIN_OUTLET";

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
    queryKey: ["inventory", "transfers", activeTenantId],
    queryFn: () => listStockTransfers({ page: 1, per_page: 100 }),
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
  const outletMap = new Map((refs?.outlets ?? []).map((o) => [o.id, o.name]));
  const destWarehouseIds = new Set(
    (refs?.warehouses ?? [])
      .filter((w) => !receiveTarget || w.outlet_id === receiveTarget.to_outlet_id)
      .map((w) => w.id),
  );
  const destLocations = (refs?.locations ?? []).filter(
    (loc) => !loc.warehouse_id || destWarehouseIds.has(loc.warehouse_id),
  );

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
      label_id: "Kode Transfer",
      label_en: "Code",
      sortable: true,
      render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
    },
    {
      key: "from_outlet_id",
      label_id: "Rute Outlet",
      label_en: "Route",
      render: (_v: unknown, row: TransferRow) => (
        <span className="text-xs font-medium">
          {outletMap.get(row.from_outlet_id) ?? row.from_outlet_id.slice(0, 8)} →{" "}
          {outletMap.get(row.to_outlet_id) ?? row.to_outlet_id.slice(0, 8)}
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
      label_id: "Lot FEFO",
      label_en: "Items",
      render: (_v: unknown, row: TransferRow) => (
        <div className="space-y-0.5 font-mono text-xs tabular-nums">
          {row.items.map((it) => (
            <div key={it.id}>
              {it.lot_code} ({it.item_name}): kirim {it.qty_sent}
              {it.qty_received ? ` / terima ${it.qty_received}` : ""}
              {it.expiry_date ? ` [exp ${it.expiry_date}]` : ""}
            </div>
          ))}
        </div>
      ),
    },
  ];

  const rows = (transfersQuery.data?.data ?? []) as TransferRow[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Mutasi Lot Antar-Outlet</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Pewarisan penuh tanggal kedaluwarsa dan biaya satuan asli antar cabang.
          </p>
        </div>
        {canCreate ? (
          <Link
            href="/inventory/transfers/create"
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
          >
            + Transfer Lot Baru
          </Link>
        ) : null}
      </div>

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
            Terima Transfer {receiveTarget.transfer_code} di{" "}
            {outletMap.get(receiveTarget.to_outlet_id) ?? "Outlet Tujuan"}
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
                      {it.item_name} · Dikirim: {it.qty_sent}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor={`rec-${it.id}`} className="block text-xs font-semibold text-[var(--text)]">
                      Qty Diterima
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
        searchPlaceholder="Cari kode transfer..."
        emptyMessage="Belum ada mutasi transfer antar-outlet."
        enableExport
        exportFilename="craftelist-stock-transfers"
        enableColumnToggle
        onRefresh={() => void transfersQuery.refetch()}
        actions={(row) => {
          if (row.status === "DRAFT") {
            return (
              <ActionButton
                type="button"
                disabled={shipMut.isPending}
                onClick={() => setShipTarget(row)}
                className="h-8 rounded-lg px-2.5 text-[11px]"
              >
                Kirim
              </ActionButton>
            );
          }
          if (row.status === "IN_TRANSIT") {
            return (
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => openReceive(row)}
                className="h-8 rounded-lg px-2.5 text-[11px]"
              >
                Terima
              </ActionButton>
            );
          }
          return null;
        }}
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
    </div>
  );
}
