"use client";

import { useState, type FormEvent } from "react";
import { ActionButton, SurfaceCard } from "@craftelist/ui/primitives";
import type { OrderRecord } from "@/lib/f5-api";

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
        <h2 className="text-lg font-bold">Lunasi &amp; Serahkan {order.order_no}</h2>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs font-mono tabular-nums space-y-1">
          <div>Total PO: Rp {Math.round(Number(order.total_amount)).toLocaleString("id-ID")}</div>
          <div>Sudah Dibayar: Rp {Math.round(Number(order.paid_amount)).toLocaleString("id-ID")}</div>
          <div className="font-bold text-[var(--primary)]">
            Sisa Tagihan: Rp {Math.round(Number(order.balance_due)).toLocaleString("id-ID")}
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <select
            value={pmId}
            onChange={(e) => setPmId(e.target.value)}
            required
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
          >
            {paymentMethods.map((pm) => (
              <option key={pm.id} value={pm.id}>
                {pm.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono tabular-nums"
          />
          <div className="flex gap-2">
            <ActionButton type="submit" disabled={busy || !pmId} className="flex-1">
              {busy ? "Memproses..." : "Konfirmasi Lunas & Serahkan"}
            </ActionButton>
            <ActionButton type="button" onClick={onCancel} className="opacity-70">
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
        <h2 className="text-lg font-bold">Void / Refund / DP Hangus</h2>
        <p className="text-xs text-[var(--text-muted)]">Pesanan: {order.order_no}</p>
        {reasonKind === "DAMAGED_FOOD_RETURN" ? (
          <div className="rounded-xl border border-[var(--danger)] bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger)]">
            Peringatan `SP-09`: Makanan yang sudah diserahkan/dibuka dilarang kembali ke stok siap jual.
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <select
            value={action}
            onChange={(e) => setAction(e.target.value as "VOID" | "REFUND" | "DP_FORFEIT")}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
          >
            <option value="VOID">VOID (Pembatalan)</option>
            <option value="REFUND">REFUND (Pengembalian Dana)</option>
            <option value="DP_FORFEIT">DP_FORFEIT (DP Hangus → Pendapatan Lain)</option>
          </select>
          <select
            value={reasonKind}
            onChange={(e) =>
              setReasonKind(
                e.target.value as
                  | "INPUT_ERROR_UNHANDLED"
                  | "DAMAGED_FOOD_RETURN"
                  | "CUSTOMER_CANCEL_PO",
              )
            }
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
          >
            <option value="CUSTOMER_CANCEL_PO">Pelanggan Batalkan PO</option>
            <option value="INPUT_ERROR_UNHANDLED">Salah Input (Shift OPEN → Pulihkan Stok)</option>
            <option value="DAMAGED_FOOD_RETURN">Retur Rusak (`SP-09`: Tanpa Restock)</option>
          </select>
          <input
            type="text"
            required
            placeholder="Alasan wajib diisi..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
          />
          <div className="flex gap-2">
            <ActionButton type="submit" disabled={busy || !reason.trim()} className="flex-1">
              {busy ? "Memproses..." : "Proses Aksi"}
            </ActionButton>
            <ActionButton type="button" onClick={onCancel} className="opacity-70">
              Batal
            </ActionButton>
          </div>
        </form>
      </SurfaceCard>
    </div>
  );
}
