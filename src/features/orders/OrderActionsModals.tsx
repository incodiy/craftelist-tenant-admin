"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ActionButton, CraftSelect, formatIdr, SurfaceCard } from "@craftelist/ui/primitives";
import type { OrderRecord } from "@/lib/f5-api";

export interface PaymentMethodRef {
  id: string;
  name: string;
  channel_type?: string;
  requires_manual_verification?: boolean;
}

export function SettleBalanceModal({
  order,
  paymentMethods,
  busy,
  onCancel,
  onConfirm,
}: {
  order: OrderRecord;
  paymentMethods: PaymentMethodRef[];
  busy: boolean;
  onCancel: () => void;
  onConfirm: (paymentMethodId: string, amount: string, requiresManual: boolean) => void;
}) {
  const [pmId, setPmId] = useState(paymentMethods[0]?.id ?? "");
  const defaultBalance = String(Math.max(0, Math.round(Number(order.balance_due ?? 0))));
  const [amount, setAmount] = useState(defaultBalance);
  const [cashTendered, setCashTendered] = useState(defaultBalance);

  const selectedPm = useMemo(
    () => paymentMethods.find((pm) => pm.id === pmId),
    [paymentMethods, pmId],
  );
  const isCash = selectedPm?.channel_type === "CASH";
  const requiresManual = Boolean(selectedPm?.requires_manual_verification);
  const change = isCash ? Math.max(0, Number(cashTendered || 0) - Number(amount || 0)) : 0;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pmId) return;
    onConfirm(pmId, amount, requiresManual);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
      <SurfaceCard className="w-full max-w-md space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[var(--text)]">
            Lunasi &amp; Serahkan {order.order_no}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Pilih metode pelunasan dan pastikan nominal sesuai sisa tagihan.
          </p>
        </div>
        <div className="space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 font-mono text-xs tabular-nums">
          <div>Total Pesanan: {formatIdr(order.total_amount)}</div>
          <div>Sudah Dibayar: {formatIdr(order.paid_amount)}</div>
          <div className="font-bold text-[var(--primary)]">
            Sisa Tagihan: {formatIdr(order.balance_due)}
          </div>
        </div>
        {requiresManual ? (
          <div className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-bg)] p-3 text-xs text-[var(--warning-fg)]">
            Metode ini memerlukan verifikasi manual. Pembayaran akan dicatat sebagai
            PENDING_MANUAL dan pesanan tetap pada status saat ini sampai disetujui.
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <CraftSelect
            id="settle-payment-method"
            label="Metode Pembayaran"
            value={pmId}
            onChange={setPmId}
            placeholder="Pilih metode pembayaran"
            options={paymentMethods.map((pm) => ({
              value: pm.id,
              label: pm.requires_manual_verification ? `${pm.name} (Verifikasi Manual)` : pm.name,
            }))}
          />
          <div className="space-y-1.5">
            <label htmlFor="settle-amount" className="block text-xs font-semibold text-[var(--text)]">
              Nominal Pelunasan (Rp)
            </label>
            <input
              id="settle-amount"
              type="number"
              min="1"
              max={Math.max(1, Math.round(Number(order.balance_due ?? 0)))}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 font-mono text-sm tabular-nums"
            />
          </div>
          {isCash ? (
            <div className="space-y-1.5">
              <label htmlFor="settle-cash" className="block text-xs font-semibold text-[var(--text)]">
                Uang Diterima (Rp)
              </label>
              <input
                id="settle-cash"
                type="number"
                min="0"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 font-mono text-sm tabular-nums"
              />
              <div className="text-right font-mono text-xs font-semibold text-[var(--success-fg)] tabular-nums">
                Kembalian: {formatIdr(String(change))}
              </div>
            </div>
          ) : null}
          <div className="flex gap-2 pt-1">
            <ActionButton type="submit" disabled={busy || !pmId} className="flex-1">
              {busy
                ? "Memproses..."
                : requiresManual
                  ? "Catat Pelunasan Manual"
                  : "Konfirmasi Lunas & Serahkan"}
            </ActionButton>
            <ActionButton type="button" onClick={onCancel} className="opacity-75">
              Batal
            </ActionButton>
          </div>
        </form>
      </SurfaceCard>
    </div>
  );
}

export function OrderVoidModal({
  order,
  busy,
  onCancel,
  onConfirm,
}: {
  order: OrderRecord;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (payload: {
    action: "VOID" | "REFUND" | "DP_FORFEIT";
    void_reason_kind: "INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO";
    refund_amount?: string;
    reason: string;
  }) => void;
}) {
  const paidNum = Number(order.paid_amount ?? 0);
  const depNum = Number(order.deposit_liability_amount ?? 0);
  const isCompleted = order.status === "COMPLETED";

  const actionOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string; description: string }> = [
      {
        value: "VOID",
        label: "Pembatalan Pesanan",
        description: isCompleted
          ? "Khusus salah input kasir pada hari atau shift aktif."
          : "Batalkan transaksi yang belum selesai diproses.",
      },
    ];
    if (paidNum > 0) {
      opts.push({
        value: "REFUND",
        label: "Pengembalian Dana (Refund)",
        description: "Kembalikan dana penuh atau sebagian ke pelanggan.",
      });
    }
    if (order.order_type === "PRE_ORDER" && depNum > 0) {
      opts.push({
        value: "DP_FORFEIT",
        label: "DP Hangus",
        description: "Uang muka dicatat sebagai pendapatan lain-lain.",
      });
    }
    return opts;
  }, [isCompleted, paidNum, depNum, order.order_type]);

  const [action, setAction] = useState<"VOID" | "REFUND" | "DP_FORFEIT">(
    isCompleted && paidNum > 0 ? "REFUND" : "VOID",
  );

  const reasonOptions = useMemo(() => {
    if (isCompleted && action === "VOID") {
      return [
        {
          value: "INPUT_ERROR_UNHANDLED",
          label: "Salah input kasir (shift aktif / hari sama)",
          description: "Stok dipulihkan otomatis bila shift masih OPEN.",
        },
      ];
    }
    if (action === "REFUND") {
      return [
        {
          value: "DAMAGED_FOOD_RETURN",
          label: "Retur produk rusak / cacat",
          description: "Stok tidak dikembalikan ke etalase siap jual.",
        },
        {
          value: "CUSTOMER_CANCEL_PO",
          label: "Pelanggan membatalkan Pre-Order",
        },
      ];
    }
    return [
      {
        value: "CUSTOMER_CANCEL_PO",
        label: "Pelanggan membatalkan Pre-Order",
      },
      {
        value: "INPUT_ERROR_UNHANDLED",
        label: "Salah input kasir (shift aktif)",
        description: "Stok dipulihkan otomatis bila shift masih OPEN.",
      },
    ];
  }, [isCompleted, action]);

  const [reasonKind, setReasonKind] = useState<
    "INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO"
  >(reasonOptions[0].value as "INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO");
  const [refundAmount, setRefundAmount] = useState(
    paidNum > 0 ? String(Math.round(paidNum)) : "",
  );
  const [reason, setReason] = useState("");

  function handleActionChange(val: string) {
    const next = val as "VOID" | "REFUND" | "DP_FORFEIT";
    setAction(next);
    if (isCompleted && next === "VOID") {
      setReasonKind("INPUT_ERROR_UNHANDLED");
    } else if (next === "REFUND") {
      setReasonKind("DAMAGED_FOOD_RETURN");
    } else {
      setReasonKind("CUSTOMER_CANCEL_PO");
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onConfirm({
      action,
      void_reason_kind: reasonKind,
      refund_amount: action === "REFUND" && refundAmount ? refundAmount : undefined,
      reason: reason.trim(),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
      <SurfaceCard className="w-full max-w-md space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[var(--text)]">
            Pembatalan &amp; Pengembalian Dana
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Pesanan: {order.order_no}</p>
        </div>
        {reasonKind === "DAMAGED_FOOD_RETURN" ? (
          <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-bg)] p-3 text-xs font-medium text-[var(--danger-fg)]">
            Peringatan: Makanan yang sudah diserahkan atau dibuka tidak akan dikembalikan ke stok
            siap jual.
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <CraftSelect
            id="void-action"
            label="Jenis Tindakan"
            value={action}
            onChange={handleActionChange}
            options={actionOptions}
          />
          <CraftSelect
            id="void-reason-kind"
            label="Kategori Alasan"
            value={reasonKind}
            onChange={(val) =>
              setReasonKind(
                val as
                  | "INPUT_ERROR_UNHANDLED"
                  | "DAMAGED_FOOD_RETURN"
                  | "CUSTOMER_CANCEL_PO",
              )
            }
            options={reasonOptions}
          />
          {action === "REFUND" ? (
            <div className="space-y-1.5">
              <label htmlFor="void-refund-amt" className="block text-xs font-semibold text-[var(--text)]">
                Nominal Refund (Maks {formatIdr(order.paid_amount)})
              </label>
              <input
                id="void-refund-amt"
                type="number"
                min="1"
                max={Math.max(1, Math.round(paidNum))}
                required
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 font-mono text-sm tabular-nums"
              />
            </div>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="void-reason-note" className="block text-xs font-semibold text-[var(--text)]">
              Catatan Alasan
            </label>
            <input
              id="void-reason-note"
              type="text"
              required
              placeholder="Tuliskan alasan singkat pembatalan..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <ActionButton type="submit" disabled={busy || !reason.trim()} className="flex-1">
              {busy ? "Memproses..." : "Proses Aksi"}
            </ActionButton>
            <ActionButton type="button" onClick={onCancel} className="opacity-75">
              Batal
            </ActionButton>
          </div>
        </form>
      </SurfaceCard>
    </div>
  );
}
