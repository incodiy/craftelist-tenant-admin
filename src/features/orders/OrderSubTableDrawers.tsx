"use client";

import {
  ActionButton,
  DetailDrawer,
  DetailKeyValueGrid,
  formatIdr,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { OrderItem, OrderPayment } from "@/lib/f5-api";
import { formatOrderDateTime, humanizeLabel, PAYMENT_KIND_LABELS, VERIFICATION_META } from "./orderColumns";

export function OrderItemDetailDrawer({
  item,
  onClose,
}: {
  item: OrderItem | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-md"
      title={item ? item.name_snapshot : "Detail Item Pesanan"}
      subtitle={item ? `SKU: ${item.sku_snapshot}` : undefined}
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {item ? (
        <div className="space-y-4">
          <DetailKeyValueGrid
            items={[
              { label: "SKU Snapshot", value: item.sku_snapshot, mono: true },
              { label: "Jumlah (Qty)", value: String(Number(item.qty)), mono: true },
              { label: "Harga Satuan", value: formatIdr(item.unit_price_snapshot), mono: true },
              { label: "Subtotal Baris", value: formatIdr(item.line_total), mono: true },
              { label: "Catatan Item", value: item.notes, fullWidth: true },
            ]}
          />
          {item.modifiers && item.modifiers.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[var(--text)]">Modifier / Tambahan</p>
              <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] text-xs">
                {item.modifiers.map((m, idx) => (
                  <div key={`${m.modifier_name}-${idx}`} className="flex items-center justify-between px-3 py-2">
                    <span className="text-[var(--text)]">{m.modifier_name}</span>
                    <span className="font-mono tabular-nums text-[var(--text-muted)]">+{formatIdr(m.price_delta)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </DetailDrawer>
  );
}

export function OrderPaymentDetailDrawer({
  payment,
  timeZone,
  onClose,
  onOpenProof,
}: {
  payment: OrderPayment | null;
  timeZone?: string;
  onClose: () => void;
  onOpenProof: (assetId: string) => void;
}) {
  const vMeta = payment
    ? VERIFICATION_META[payment.verification_status] ?? {
        label: humanizeLabel({}, payment.verification_status),
        tone: "neutral" as const,
      }
    : null;
  return (
    <DetailDrawer
      open={Boolean(payment)}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-md"
      title={payment ? humanizeLabel(PAYMENT_KIND_LABELS, payment.payment_kind) : "Detail Pembayaran"}
      badge={vMeta ? <StatusBadge label={vMeta.label} tone={vMeta.tone} dot /> : null}
      footer={
        <>
          {payment?.proof_asset_id ? (
            <ActionButton
              onClick={() => {
                const aid = payment.proof_asset_id!;
                onClose();
                onOpenProof(aid);
              }}
            >
              Lihat Bukti Transfer
            </ActionButton>
          ) : null}
          <ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>
        </>
      }
    >
      {payment ? (
        <DetailKeyValueGrid
          items={[
            { label: "ID Pembayaran", value: payment.id, mono: true, fullWidth: true },
            { label: "Nominal", value: formatIdr(payment.amount), mono: true },
            { label: "Status Verifikasi", value: vMeta?.label ?? payment.verification_status },
            {
              label: "Waktu Bayar",
              value: payment.paid_at ? formatOrderDateTime(payment.paid_at, timeZone) : null,
              mono: true,
              fullWidth: true,
            },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}
