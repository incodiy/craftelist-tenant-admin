"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CraftReservationCountdown } from "@craftelist/ui/payment";
import {
  ActionButton,
  AlertTriangle,
  CraftSelect,
  DetailDrawer,
  formatIdr,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { OrderPayment, OrderRecord } from "@/lib/f5-api";
import { parseDecimalToScaled } from "@/features/pos/pos-utils";
import {
  filterManualPaymentMethods,
  PAYMENT_KIND_LABELS,
  scaledToWholeRupiahString,
} from "./orderColumns";
export { OrderPaymentModal, type PaymentMethodRef } from "./OrderPaymentModal";
import type { PaymentMethodRef } from "./OrderPaymentModal";

export function OrderVerifyModal({
  order,
  payment,
  busy,
  onCancel,
  onOpenProof,
  onDecision,
}: {
  order: OrderRecord;
  payment: OrderPayment;
  busy: boolean;
  onCancel: () => void;
  onOpenProof: (assetId: string) => void;
  onDecision: (decision: "APPROVE" | "REJECT", notes?: string) => void;
}) {
  const [notes, setNotes] = useState("");
  const ttlExpired = Boolean(
    order.reservation_expires_at && new Date(order.reservation_expires_at).getTime() < Date.now(),
  );

  return (
    <DetailDrawer
      open
      onClose={onCancel}
      variant="modal"
      maxWidthClass="max-w-md"
      title={`Review Pembayaran ${order.order_no}`}
      subtitle="Periksa nominal dan bukti transfer sebelum menyetujui."
    >
      <div className="space-y-3.5 text-xs">
        <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 font-mono tabular-nums">
          <div className="flex justify-between">
            <span className="font-sans text-[var(--text-muted)]">Jenis Pembayaran</span>
            <span className="font-sans font-semibold text-[var(--text)]">
              {PAYMENT_KIND_LABELS[payment.payment_kind] ?? payment.payment_kind}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-sans text-[var(--text-muted)]">Total Pesanan</span>
            <span>{formatIdr(order.total_amount)}</span>
          </div>
          <div className="flex justify-between border-t border-[var(--border)] pt-1.5 text-sm font-bold text-[var(--primary)]">
            <span className="font-sans">Nominal Transfer Diajukan</span>
            <span>{formatIdr(payment.amount)}</span>
          </div>
        </div>

        {order.reservation_expires_at ? (
          <div
            className={`flex items-start gap-2 rounded-xl border p-2.5 ${
              ttlExpired
                ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                : "border-[var(--warning)]/35 bg-[var(--warning-bg)] text-[var(--warning-fg)]"
            }`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              {ttlExpired ? (
                <p className="font-semibold">
                  Batas reservasi TTL sudah lewat. Backend akan memeriksa ulang sisa kuota PO sebelum mengonfirmasi.
                </p>
              ) : (
                <p>
                  Sisa waktu reservasi:{" "}
                  <CraftReservationCountdown expiresAt={order.reservation_expires_at} />
                </p>
              )}
            </div>
          </div>
        ) : null}

        {payment.proof_asset_id ? (
          <ActionButton
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => onOpenProof(payment.proof_asset_id!)}
          >
            Lihat Lampiran Bukti Transfer
          </ActionButton>
        ) : (
          <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3 py-2 text-[var(--text-muted)]">
            Tidak ada lampiran bukti transfer yang diunggah.
          </p>
        )}

        <label className="block space-y-1">
          <span className="font-semibold text-[var(--text)]">Catatan Verifikasi (opsional)</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Mis. Mutasi BCA cocok atas nama..."
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
          />
        </label>

        <div className="flex flex-wrap gap-2 pt-1">
          <ActionButton
            type="button"
            disabled={busy}
            className="flex-1"
            onClick={() => onDecision("APPROVE", notes.trim() || undefined)}
          >
            {busy ? "Memproses..." : "Setujui Pembayaran"}
          </ActionButton>
          <ActionButton
            type="button"
            variant="danger"
            disabled={busy}
            onClick={() => onDecision("REJECT", notes.trim() || undefined)}
          >
            Tolak
          </ActionButton>
          <ActionButton type="button" variant="secondary" onClick={onCancel}>
            Batal
          </ActionButton>
        </div>
      </div>
    </DetailDrawer>
  );
}

export function OrderVoidModal({
  order,
  paymentMethods,
  originShiftStatus,
  busy,
  onCancel,
  onConfirm,
}: {
  order: OrderRecord;
  paymentMethods: PaymentMethodRef[];
  originShiftStatus?: "OPEN" | "CLOSED" | "UNKNOWN";
  busy: boolean;
  onCancel: () => void;
  onConfirm: (payload: {
    action: "VOID" | "REFUND" | "DP_FORFEIT";
    void_reason_kind: "INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO";
    refund_amount?: string;
    refund_payment_method_id?: string;
    reason: string;
  }) => void;
}) {
  const manualPms = useMemo(() => filterManualPaymentMethods(paymentMethods), [paymentMethods]);
  const paidScaled = parseDecimalToScaled(order.paid_amount);
  const depScaled = parseDecimalToScaled(order.deposit_liability_amount);
  const isCompleted = order.status === "COMPLETED";

  const actionOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string; description: string }> = [
      {
        value: "VOID",
        label: "Pembatalan Pesanan (Void)",
        description: isCompleted ? "Khusus salah input kasir pada shift aktif." : "Batalkan pesanan belum selesai.",
      },
    ];
    if (paidScaled > BigInt(0)) {
      opts.push({
        value: "REFUND",
        label: "Pengembalian Dana (Refund)",
        description: "Kembalikan dana penuh atau sebagian ke pelanggan.",
      });
    }
    if (order.order_type === "PRE_ORDER" && depScaled > BigInt(0)) {
      opts.push({
        value: "DP_FORFEIT",
        label: "DP Hangus",
        description: "Uang muka dicatat sebagai pendapatan lain-lain.",
      });
    }
    return opts;
  }, [isCompleted, paidScaled, depScaled, order.order_type]);

  const [action, setAction] = useState<"VOID" | "REFUND" | "DP_FORFEIT">(
    isCompleted && paidScaled > BigInt(0) ? "REFUND" : "VOID",
  );
  const reasonOptions = useMemo(() => {
    if (isCompleted && action === "VOID") {
      return [{ value: "INPUT_ERROR_UNHANDLED", label: "Salah input kasir (shift aktif)", description: "Stok dipulihkan otomatis bila shift masih OPEN." }];
    }
    if (action === "REFUND") {
      return [
        { value: "DAMAGED_FOOD_RETURN", label: "Retur produk rusak / cacat", description: "Stok tidak dikembalikan ke etalase siap jual." },
        { value: "CUSTOMER_CANCEL_PO", label: "Pelanggan membatalkan Pre-Order" },
      ];
    }
    return [
      { value: "CUSTOMER_CANCEL_PO", label: "Pelanggan membatalkan Pre-Order" },
      { value: "INPUT_ERROR_UNHANDLED", label: "Salah input kasir (shift aktif)", description: "Stok dipulihkan otomatis bila shift masih OPEN." },
    ];
  }, [isCompleted, action]);

  const [reasonKind, setReasonKind] = useState<"INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO">(
    reasonOptions[0].value as "INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO",
  );
  const [refundAmount, setRefundAmount] = useState(
    paidScaled > BigInt(0) ? scaledToWholeRupiahString(paidScaled) : "",
  );
  const [refundPmId, setRefundPmId] = useState("");
  const [reason, setReason] = useState("");

  function handleActionChange(val: string) {
    const next = val as "VOID" | "REFUND" | "DP_FORFEIT";
    setAction(next);
    if (isCompleted && next === "VOID") setReasonKind("INPUT_ERROR_UNHANDLED");
    else if (next === "REFUND") setReasonKind("DAMAGED_FOOD_RETURN");
    else setReasonKind("CUSTOMER_CANCEL_PO");
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onConfirm({
      action,
      void_reason_kind: reasonKind,
      refund_amount: action === "REFUND" && refundAmount ? refundAmount : undefined,
      refund_payment_method_id: (action === "REFUND" || action === "DP_FORFEIT") && refundPmId ? refundPmId : undefined,
      reason: reason.trim(),
    });
  }

  const closedShiftVoidWarning =
    action === "VOID" && reasonKind === "INPUT_ERROR_UNHANDLED" && originShiftStatus === "CLOSED";

  return (
    <DetailDrawer
      open
      onClose={onCancel}
      variant="modal"
      maxWidthClass="max-w-md"
      title="Pembatalan & Pengembalian Dana"
      subtitle={`Pesanan: ${order.order_no}`}
    >
      <div className="space-y-3.5 text-sm">
        {reasonKind === "DAMAGED_FOOD_RETURN" ? (
          <div className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)] p-3 text-xs font-medium text-[var(--danger-fg)]">
            Peringatan (SP-09): Produk yang sudah diserahkan/rusak tidak akan dikembalikan ke stok siap jual.
          </div>
        ) : null}
        {closedShiftVoidWarning ? (
          <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)] p-3 text-xs font-medium text-[var(--warning-fg)]">
            Shift kasir asal sudah <strong>CLOSED</strong>. Pesanan yang sudah memotong stok FEFO akan ditolak saat di-VOID; gunakan <strong>Refund</strong>.
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3">
          <CraftSelect id="void-action" label="Jenis Tindakan" value={action} onChange={handleActionChange} options={actionOptions} />
          <CraftSelect
            id="void-reason-kind"
            label="Kategori Alasan"
            value={reasonKind}
            onChange={(val) => setReasonKind(val as "INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO")}
            options={reasonOptions}
          />
          {action === "REFUND" ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="void-refund-amt" className="block text-xs font-semibold text-[var(--text)]">
                  Nominal Refund (Maks {formatIdr(order.paid_amount)})
                </label>
                <FormattedNumberInput
                  id="void-refund-amt"
                  allowDecimal={false}
                  required
                  value={refundAmount}
                  onValueChange={setRefundAmount}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <CraftSelect
                id="void-refund-pm"
                label="Metode Pengembalian Dana"
                value={refundPmId}
                onChange={setRefundPmId}
                options={[
                  { value: "", label: "Proporsional Otomatis (sesuai metode bayar awal)" },
                  ...manualPms.map((pm) => ({ value: pm.id, label: pm.name })),
                ]}
              />
            </>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="void-reason-note" className="block text-xs font-semibold text-[var(--text)]">
              Catatan Alasan *
            </label>
            <input
              id="void-reason-note"
              type="text"
              required
              placeholder="Tuliskan alasan singkat pembatalan..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <ActionButton type="submit" variant="danger" disabled={busy || !reason.trim()} className="flex-1">
              {busy ? "Memproses..." : "Proses Aksi"}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={onCancel}>
              Batal
            </ActionButton>
          </div>
        </form>
      </div>
    </DetailDrawer>
  );
}
