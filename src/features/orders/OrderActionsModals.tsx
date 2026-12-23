"use client";

import { useState, type FormEvent } from "react";
import { ActionButton, CraftSelect, SurfaceCard } from "@craftelist/ui/primitives";
import type { OrderRecord } from "@/lib/f5-api";

const VOID_ACTION_OPTIONS = [
  {
    value: "VOID",
    label: "Pembatalan Pesanan",
    description: "Batalkan transaksi yang belum selesai diproses.",
  },
  {
    value: "REFUND",
    label: "Pengembalian Dana (Refund)",
    description: "Kembalikan dana ke pelanggan atas pesanan yang dibatalkan.",
  },
  {
    value: "DP_FORFEIT",
    label: "DP Hangus",
    description: "Uang muka dicatat sebagai pendapatan lain-lain.",
  },
];

const VOID_REASON_OPTIONS = [
  {
    value: "CUSTOMER_CANCEL_PO",
    label: "Pelanggan membatalkan Pre-Order",
  },
  {
    value: "INPUT_ERROR_UNHANDLED",
    label: "Salah input kasir (shift aktif)",
    description: "Stok akan dipulihkan otomatis selama shift masih terbuka.",
  },
  {
    value: "DAMAGED_FOOD_RETURN",
    label: "Retur produk rusak / cacat",
    description: "Stok tidak dikembalikan ke etalase siap jual.",
  },
];

export function SettleBalanceModal({
  order,
  paymentMethods,
  busy,
  onCancel,
  onConfirm,
}: {
  order: OrderRecord;
  paymentMethods: Array<{ id: string; name: string }>;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (paymentMethodId: string, amount: string) => void;
}) {
  const [pmId, setPmId] = useState(paymentMethods[0]?.id ?? "");
  const [amount, setAmount] = useState(String(Math.round(Number(order.balance_due))));

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pmId) return;
    onConfirm(pmId, amount);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
      <SurfaceCard className="w-full max-w-md space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[var(--text)]">Lunasi &amp; Serahkan {order.order_no}</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Pilih metode pelunasan dan pastikan nominal sesuai.</p>
        </div>
        <div className="space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 font-mono text-xs tabular-nums">
          <div>Total Pesanan: Rp {Math.round(Number(order.total_amount)).toLocaleString("id-ID")}</div>
          <div>Sudah Dibayar: Rp {Math.round(Number(order.paid_amount)).toLocaleString("id-ID")}</div>
          <div className="font-bold text-[var(--primary)]">
            Sisa Tagihan: Rp {Math.round(Number(order.balance_due)).toLocaleString("id-ID")}
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <CraftSelect
            id="settle-payment-method"
            label="Metode Pembayaran"
            value={pmId}
            onChange={setPmId}
            placeholder="Pilih metode pembayaran"
            options={paymentMethods.map((pm) => ({ value: pm.id, label: pm.name }))}
          />
          <div className="space-y-1.5">
            <label htmlFor="settle-amount" className="block text-xs font-semibold text-[var(--text)]">
              Nominal Pelunasan (Rp)
            </label>
            <input
              id="settle-amount"
              type="number"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 font-mono text-sm tabular-nums"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <ActionButton type="submit" disabled={busy || !pmId} className="flex-1">
              {busy ? "Memproses..." : "Konfirmasi Lunas & Serahkan"}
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
  const [action, setAction] = useState<"VOID" | "REFUND" | "DP_FORFEIT">("VOID");
  const [reasonKind, setReasonKind] = useState<
    "INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO"
  >("CUSTOMER_CANCEL_PO");
  const [reason, setReason] = useState("");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onConfirm({
      action,
      void_reason_kind: reasonKind,
      reason: reason.trim(),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
      <SurfaceCard className="w-full max-w-md space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[var(--text)]">Pembatalan &amp; Pengembalian Dana</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Pesanan: {order.order_no}</p>
        </div>
        {reasonKind === "DAMAGED_FOOD_RETURN" ? (
          <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-bg)] p-3 text-xs font-medium text-[var(--danger-fg)]">
            Peringatan: Makanan yang sudah diserahkan atau dibuka tidak akan dikembalikan ke stok siap jual.
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <CraftSelect
            id="void-action"
            label="Jenis Tindakan"
            value={action}
            onChange={(val) => setAction(val as "VOID" | "REFUND" | "DP_FORFEIT")}
            options={VOID_ACTION_OPTIONS}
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
            options={VOID_REASON_OPTIONS}
          />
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
