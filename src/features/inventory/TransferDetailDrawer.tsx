"use client";

import Link from "next/link";
import {
  ActionButton,
  ArrowRight,
  DetailDrawer,
  formatIdr,
  ItemThumbnail,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { StockTransferDto } from "@/lib/f6a-api";
import {
  formatCostOrLocked,
  formatHumanDateTime,
  formatQty,
  ITEM_TYPE_LABEL,
  TRANSFER_STATUS_META,
} from "./inventory-labels";

interface TransferDetailDrawerProps {
  transfer: StockTransferDto | null;
  canManage?: boolean;
  onClose: () => void;
  onRequestShip?: (row: StockTransferDto) => void;
  onRequestReceive?: (row: StockTransferDto) => void;
  onRequestCancel?: (row: StockTransferDto) => void;
}

export function TransferDetailDrawer({
  transfer,
  canManage = false,
  onClose,
  onRequestShip,
  onRequestReceive,
  onRequestCancel,
}: TransferDetailDrawerProps) {
  const meta = transfer
    ? TRANSFER_STATUS_META[transfer.status] ?? { label: transfer.status, tone: "neutral" as const }
    : null;

  return (
    <DetailDrawer
      open={Boolean(transfer)}
      onClose={onClose}
      title={transfer ? `Transfer ${transfer.transfer_code}` : "Detail Transfer Antar-Outlet"}
      subtitle={transfer ? `${transfer.from_outlet_name} → ${transfer.to_outlet_name}` : undefined}
      badge={meta ? <StatusBadge label={meta.label} tone={meta.tone} dot /> : null}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          {transfer && canManage && transfer.status === "DRAFT" ? (
            <Link
              href={`/inventory/transfers/${transfer.id}/edit`}
              className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
            >
              Edit Draf
            </Link>
          ) : null}
          {transfer && canManage && onRequestCancel && (transfer.status === "DRAFT" || transfer.status === "IN_TRANSIT") ? (
            <ActionButton
              type="button"
              variant="danger"
              onClick={() => {
                onClose();
                onRequestCancel(transfer);
              }}
            >
              {transfer.status === "IN_TRANSIT" ? "Batalkan & Pulihkan" : "Batalkan Draf"}
            </ActionButton>
          ) : null}
          {transfer && canManage && onRequestShip && transfer.status === "DRAFT" ? (
            <ActionButton
              type="button"
              onClick={() => {
                onClose();
                onRequestShip(transfer);
              }}
            >
              Kirim Sekarang
            </ActionButton>
          ) : null}
          {transfer && canManage && onRequestReceive && transfer.status === "IN_TRANSIT" ? (
            <ActionButton
              type="button"
              onClick={() => {
                onClose();
                onRequestReceive(transfer);
              }}
            >
              Terima Transfer
            </ActionButton>
          ) : null}
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
        </>
      }
    >
      {transfer ? (
        <div className="space-y-5">
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[var(--text)]">
              <span>{transfer.from_outlet_name}</span>
              <ArrowRight className="h-4 w-4 text-[var(--primary)]" />
              <span>{transfer.to_outlet_name}</span>
            </div>
            <div className="grid grid-cols-1 gap-2 text-xs text-[var(--text-muted)] sm:grid-cols-3">
              <div>
                <p>Dibuat</p>
                <p className="font-semibold text-[var(--text)]">{formatHumanDateTime(transfer.created_at)}</p>
              </div>
              <div>
                <p>Dikirim</p>
                <p className="font-semibold text-[var(--text)]">{formatHumanDateTime(transfer.shipped_at)}</p>
              </div>
              <div>
                <p>Diterima</p>
                <p className="font-semibold text-[var(--text)]">{formatHumanDateTime(transfer.received_at)}</p>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2.5 text-xs">
              <span className="text-[var(--text-muted)]">Total Nilai Barang Ditransfer</span>
              <span className="font-mono text-sm font-bold text-[var(--text)] tabular-nums">
                {formatCostOrLocked(transfer.total_transfer_value, transfer.cost_visible, formatIdr)}
              </span>
            </div>
          </div>

          {transfer.notes ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 px-3.5 py-2.5 text-xs">
              <p className="font-semibold text-[var(--text)]">Catatan Transfer</p>
              <p className="mt-0.5 text-[var(--text-muted)]">{transfer.notes}</p>
            </div>
          ) : null}

          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--text)]">
              Daftar Lot Ditransfer ({transfer.items.length})
            </h3>
            {transfer.items.map((it) => (
              <div
                key={it.id}
                className="flex flex-wrap items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3"
              >
                <ItemThumbnail
                  src={it.image_url}
                  alt={it.item_name}
                  itemType={it.item_type}
                  size="md"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--text)]">{it.item_name}</p>
                    <StatusBadge label={ITEM_TYPE_LABEL[it.item_type] ?? it.item_type} tone="neutral" />
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Lot asal: <span className="font-mono text-[var(--primary)]">{it.lot_code}</span>
                    {it.dest_lot_code ? (
                      <>
                        {" "}→ Lot tujuan: <span className="font-mono text-[var(--text)]">{it.dest_lot_code}</span>
                      </>
                    ) : null}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Kirim:{" "}
                    <span className="font-mono font-semibold text-[var(--text)] tabular-nums">
                      {formatQty(it.qty_sent, it.base_unit_code)}
                    </span>
                    {it.qty_received ? (
                      <>
                        {" "}· Terima:{" "}
                        <span className="font-mono font-semibold text-[var(--success-fg)] tabular-nums">
                          {formatQty(it.qty_received, it.base_unit_code)}
                        </span>
                      </>
                    ) : null}
                    {it.expiry_date ? ` · Kedaluwarsa: ${it.expiry_date}` : ""}
                  </p>
                  {it.dest_location_name ? (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Disimpan di: <strong className="text-[var(--text)]">{it.dest_location_name}</strong>
                    </p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right font-mono tabular-nums">
                  <p className="text-sm font-bold text-[var(--text)]">
                    {formatCostOrLocked(it.line_value, transfer.cost_visible, formatIdr)}
                  </p>
                  {transfer.cost_visible && it.actual_unit_cost !== null ? (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {formatIdr(it.actual_unit_cost)}/{it.base_unit_code}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </section>
        </div>
      ) : null}
    </DetailDrawer>
  );
}
