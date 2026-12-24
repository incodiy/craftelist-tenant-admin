"use client";

import { useState, type FormEvent } from "react";
import { ActionButton, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { OrderRecord } from "@/lib/f5-api";

export interface PaymentMethodOption {
  id: string;
  code: string;
  name: string;
  channel_type: string;
}

export function PosPaymentSheet({
  totalAmount,
  orderType,
  paymentMethods,
  busy,
  onCancel,
  onConfirm,
}: {
  totalAmount: number;
  orderType: "WALK_IN" | "PRE_ORDER";
  paymentMethods: PaymentMethodOption[];
  busy: boolean;
  onCancel: () => void;
  onConfirm: (payload: {
    paymentMethodId: string;
    paymentKind: "FULL" | "DEPOSIT_DP";
    amount: string;
  }) => void;
}) {
  const [pmId, setPmId] = useState(paymentMethods[0]?.id ?? "");
  const [kind, setKind] = useState<"FULL" | "DEPOSIT_DP">(
    orderType === "PRE_ORDER" ? "DEPOSIT_DP" : "FULL",
  );
  const [paidAmount, setPaidAmount] = useState(
    String(orderType === "PRE_ORDER" ? Math.round(totalAmount * 0.5) : Math.round(totalAmount)),
  );
  const [cashTendered, setCashTendered] = useState(String(Math.round(totalAmount)));

  const change = Math.max(0, Number(cashTendered || 0) - Number(paidAmount || 0));

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pmId) return;
    onConfirm({ paymentMethodId: pmId, paymentKind: kind, amount: paidAmount });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
      <SurfaceCard className="w-full max-w-md space-y-4">
        <header className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Konfirmasi Pembayaran</h2>
          <StatusBadge label={orderType} tone={orderType === "PRE_ORDER" ? "warning" : "success"} />
        </header>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-center">
          <div className="text-xs text-[var(--text-muted)]">Total Tagihan</div>
          <div className="font-mono text-2xl font-bold tabular-nums">
            Rp {Math.round(totalAmount).toLocaleString("id-ID")}
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div className="flex gap-2">
            <ActionButton
              type="button"
              onClick={() => {
                setKind("FULL");
                setPaidAmount(String(Math.round(totalAmount)));
              }}
              className={kind === "FULL" ? "flex-1" : "flex-1 opacity-60"}
            >
              Lunas Penuh
            </ActionButton>
            {orderType === "PRE_ORDER" ? (
              <ActionButton
                type="button"
                onClick={() => {
                  setKind("DEPOSIT_DP");
                  setPaidAmount(String(Math.round(totalAmount * 0.5)));
                }}
                className={kind === "DEPOSIT_DP" ? "flex-1" : "flex-1 opacity-60"}
              >
                DP 50%
              </ActionButton>
            ) : null}
          </div>
          <label className="block space-y-1">
            <span className="font-medium">Metode Pembayaran</span>
            <select
              value={pmId}
              onChange={(e) => setPmId(e.target.value)}
              required
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
            >
              {paymentMethods.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {pm.name} ({pm.channel_type})
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Nominal Dibayar (Rp)</span>
            <input
              type="number"
              min="1"
              required
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Uang Diterima / Kembalian</span>
            <input
              type="number"
              min="0"
              value={cashTendered}
              onChange={(e) => setCashTendered(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono tabular-nums"
            />
            <div className="text-right font-mono text-xs text-[var(--success)] tabular-nums">
              Kembalian: Rp {change.toLocaleString("id-ID")}
            </div>
          </label>
          <div className="flex gap-2">
            <ActionButton type="submit" disabled={busy || !pmId} className="flex-1">
              {busy ? "Memproses..." : "Selesaikan & Cetak"}
            </ActionButton>
            <ActionButton
              type="button"
              onClick={onCancel}
              className="bg-[var(--surface-elevated)] text-[var(--text)]"
            >
              Batal
            </ActionButton>
          </div>
        </form>
      </SurfaceCard>
    </div>
  );
}

export function PosReceiptPreview({
  order,
  onClose,
}: {
  order: OrderRecord;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <SurfaceCard className="w-full max-w-sm space-y-4">
        <div className="mx-auto w-[280px] rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] p-4 font-mono text-xs print:w-full print:border-0">
          <div className="text-center font-bold">CRAFTELIST BAKERY</div>
          <div className="text-center text-[var(--text-muted)]">{order.order_no}</div>
          <div className="my-2 border-t border-dashed border-[var(--border)]" />
          {(order.items ?? []).map((it) => (
            <div key={it.id} className="flex justify-between gap-2 py-0.5 tabular-nums">
              <span className="truncate">
                {it.name_snapshot} x{Number(it.qty)}
              </span>
              <span>Rp {Math.round(Number(it.line_total)).toLocaleString("id-ID")}</span>
            </div>
          ))}
          <div className="my-2 border-t border-dashed border-[var(--border)]" />
          <div className="flex justify-between tabular-nums">
            <span>SUBTOTAL</span>
            <span>Rp {Math.round(Number(order.subtotal_amount)).toLocaleString("id-ID")}</span>
          </div>
          {Number(order.discount_amount ?? 0) > 0 ? (
            <div className="flex justify-between tabular-nums">
              <span>DISKON</span>
              <span>-Rp {Math.round(Number(order.discount_amount)).toLocaleString("id-ID")}</span>
            </div>
          ) : null}
          {Number(order.service_charge_amount ?? 0) > 0 ? (
            <div className="flex justify-between tabular-nums">
              <span>SERVICE</span>
              <span>Rp {Math.round(Number(order.service_charge_amount)).toLocaleString("id-ID")}</span>
            </div>
          ) : null}
          {Number(order.tax_amount ?? 0) > 0 ? (
            <div className="flex justify-between tabular-nums">
              <span>PAJAK</span>
              <span>Rp {Math.round(Number(order.tax_amount)).toLocaleString("id-ID")}</span>
            </div>
          ) : null}
          <div className="flex justify-between font-bold tabular-nums">
            <span>TOTAL</span>
            <span>Rp {Math.round(Number(order.total_amount)).toLocaleString("id-ID")}</span>
          </div>
          <div className="flex justify-between tabular-nums">
            <span>DIBAYAR</span>
            <span>Rp {Math.round(Number(order.paid_amount)).toLocaleString("id-ID")}</span>
          </div>
          <div className="mt-2 text-center text-[10px] text-[var(--text-muted)]">
            Status: {order.status}
          </div>
        </div>
        <div className="flex gap-2 print:hidden">
          <ActionButton type="button" onClick={() => window.print()} className="flex-1">
            Cetak Struk (58/80mm)
          </ActionButton>
          <ActionButton type="button" onClick={onClose}>
            Tutup
          </ActionButton>
        </div>
      </SurfaceCard>
    </div>
  );
}
