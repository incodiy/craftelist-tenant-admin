"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ActionButton, CraftSelect, DetailDrawer, formatIdr } from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { CashierShift, OrderRecord } from "@/lib/f5-api";
import { parseDecimalToScaled } from "@/features/pos/pos-utils";
import { filterManualPaymentMethods, scaledToWholeRupiahString } from "./orderColumns";

export interface PaymentMethodRef {
  id: string;
  name: string;
  channel_type: string;
  is_active: boolean;
  requires_manual_verification?: boolean;
}

export function OrderPaymentModal({
  order,
  paymentMethods,
  openShifts,
  busy,
  onCancel,
  onConfirm,
}: {
  order: OrderRecord;
  paymentMethods: PaymentMethodRef[];
  openShifts: CashierShift[];
  busy: boolean;
  onCancel: () => void;
  onConfirm: (payload: {
    payment_method_id: string;
    payment_kind: "FULL" | "DEPOSIT_DP" | "BALANCE_SETTLEMENT";
    amount: string;
    cashier_shift_id?: string;
    counter_confirmed?: boolean;
    complete_if_paid?: boolean;
  }) => void;
}) {
  const manualPms = useMemo(() => filterManualPaymentMethods(paymentMethods), [paymentMethods]);
  const [pmId, setPmId] = useState(manualPms[0]?.id ?? "");

  const balanceScaled = parseDecimalToScaled(order.balance_due);
  const paidScaled = parseDecimalToScaled(order.paid_amount);
  const defaultBalance = scaledToWholeRupiahString(balanceScaled > BigInt(0) ? balanceScaled : BigInt(0));

  const kindOptions = useMemo(() => {
    if (order.order_type === "WALK_IN") {
      return [
        { value: "FULL", label: "Pembayaran Penuh", description: "Harus sama dengan sisa tagihan" },
        ...(paidScaled > BigInt(0)
          ? [{ value: "BALANCE_SETTLEMENT", label: "Pelunasan Sisa", description: "Pelunasan split atau sisa" }]
          : []),
      ];
    }
    return [
      ...(paidScaled <= BigInt(0)
        ? [{ value: "DEPOSIT_DP", label: "Uang Muka (DP)", description: "Catat DP sebagai titipan Pre-Order" }]
        : [{ value: "BALANCE_SETTLEMENT", label: "Pelunasan", description: "Lunasi sebagian atau seluruh sisa" }]),
      { value: "FULL", label: "Pembayaran Penuh", description: "Harus sama dengan sisa tagihan" },
    ];
  }, [order.order_type, paidScaled]);

  const [paymentKind, setPaymentKind] = useState<"FULL" | "DEPOSIT_DP" | "BALANCE_SETTLEMENT">(
    order.status === "READY" && paidScaled > BigInt(0)
      ? "BALANCE_SETTLEMENT"
      : order.order_type === "PRE_ORDER" && paidScaled <= BigInt(0)
        ? "DEPOSIT_DP"
        : "FULL",
  );
  const [amount, setAmount] = useState(defaultBalance);
  const [cashTendered, setCashTendered] = useState(defaultBalance);
  const [counterConfirmed, setCounterConfirmed] = useState(false);
  const [completeIfPaid, setCompleteIfPaid] = useState(order.status === "READY");
  const [formErr, setFormErr] = useState<string | null>(null);

  const selectedPm = useMemo(() => manualPms.find((pm) => pm.id === pmId), [manualPms, pmId]);
  const isCash = selectedPm?.channel_type === "CASH";
  const isStaticQris = selectedPm?.channel_type === "STATIC_QRIS";
  const requiresManual =
    Boolean(selectedPm?.requires_manual_verification) && !(isStaticQris && counterConfirmed);
  const amountScaled = parseDecimalToScaled(amount);
  const tenderedScaled = parseDecimalToScaled(cashTendered);
  const changeScaled = isCash && tenderedScaled > amountScaled ? tenderedScaled - amountScaled : BigInt(0);
  const activeShift = openShifts.find((s) => s.outlet_id === order.outlet_id && s.status === "OPEN");

  function handleKindChange(val: string) {
    const next = val as "FULL" | "DEPOSIT_DP" | "BALANCE_SETTLEMENT";
    setPaymentKind(next);
    if (next === "FULL") {
      setAmount(defaultBalance);
      setCashTendered(defaultBalance);
    }
    setFormErr(null);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pmId) {
      setFormErr("Pilih metode pembayaran aktif terlebih dahulu.");
      return;
    }
    if (amountScaled <= BigInt(0)) {
      setFormErr("Nominal pembayaran wajib lebih dari Rp 0.");
      return;
    }
    if (amountScaled > balanceScaled) {
      setFormErr(`Nominal tidak boleh melebihi sisa tagihan (${formatIdr(order.balance_due)}).`);
      return;
    }
    if (paymentKind === "FULL" && amountScaled !== balanceScaled) {
      setFormErr(`Pembayaran penuh harus sama persis dengan sisa tagihan (${formatIdr(order.balance_due)}).`);
      return;
    }
    setFormErr(null);
    onConfirm({
      payment_method_id: pmId,
      payment_kind: paymentKind,
      amount,
      cashier_shift_id: activeShift?.id,
      counter_confirmed: isStaticQris ? counterConfirmed : undefined,
      complete_if_paid: order.status === "READY" && !requiresManual && completeIfPaid,
    });
  }

  return (
    <DetailDrawer
      open
      onClose={onCancel}
      variant="modal"
      maxWidthClass="max-w-md"
      title={order.status === "READY" ? `Lunasi & Serahkan ${order.order_no}` : `Catat Pembayaran ${order.order_no}`}
      subtitle="Pilih metode pembayaran aktif (non-gateway otomatis) sesuai transaksi fisik."
    >
      <div className="space-y-4">
        <div className="space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 font-mono text-xs tabular-nums">
          <div className="flex justify-between">
            <span className="font-sans text-[var(--text-muted)]">Total Pesanan</span>
            <span>{formatIdr(order.total_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-sans text-[var(--text-muted)]">Sudah Dibayar</span>
            <span>{formatIdr(order.paid_amount)}</span>
          </div>
          <div className="flex justify-between border-t border-[var(--border)] pt-1 font-bold text-[var(--primary)]">
            <span className="font-sans">Sisa Tagihan</span>
            <span>{formatIdr(order.balance_due)}</span>
          </div>
        </div>

        {manualPms.length === 0 ? (
          <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger-fg)]">
            Belum ada metode pembayaran manual/kasir yang aktif. Aktifkan di Master Metode Pembayaran.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
            <CraftSelect
              id="settle-payment-method"
              label="Metode Pembayaran"
              value={pmId}
              onChange={(v) => {
                setPmId(v);
                setCounterConfirmed(false);
                setFormErr(null);
              }}
              placeholder="Pilih metode pembayaran"
              options={manualPms.map((pm) => ({
                value: pm.id,
                label: pm.requires_manual_verification ? `${pm.name} (Manual)` : pm.name,
              }))}
            />

            <CraftSelect
              id="settle-payment-kind"
              label="Jenis Pembayaran"
              value={paymentKind}
              onChange={handleKindChange}
              options={kindOptions}
            />

            <div className="space-y-1.5">
              <label htmlFor="settle-amount" className="block text-xs font-semibold text-[var(--text)]">
                Nominal Pembayaran (Rp)
              </label>
              <FormattedNumberInput
                id="settle-amount"
                allowDecimal={false}
                required
                value={amount}
                onValueChange={(raw) => {
                  setAmount(raw);
                  setFormErr(null);
                }}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 font-mono text-sm tabular-nums"
              />
            </div>

            {isStaticQris ? (
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={counterConfirmed}
                  onChange={(e) => setCounterConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[var(--primary)]"
                />
                <span>
                  <strong className="text-[var(--text)]">Konfirmasi diterima di meja kasir</strong>
                  <span className="block text-[var(--text-muted)]">
                    Mencatat QRIS statis sebagai terverifikasi dengan jejak audit pengguna.
                  </span>
                </span>
              </label>
            ) : null}

            {requiresManual ? (
              <div className="rounded-xl border border-[var(--warning)]/35 bg-[var(--warning-bg)] p-3 text-xs text-[var(--warning-fg)]">
                Metode ini memerlukan verifikasi manual. Pembayaran akan dicatat sebagai{" "}
                <strong>Menunggu Verifikasi</strong> dan status pesanan belum diselesaikan sebelum disetujui.
              </div>
            ) : null}

            {isCash ? (
              <div className="space-y-1.5">
                <label htmlFor="settle-cash" className="block text-xs font-semibold text-[var(--text)]">
                  Uang Diterima (Rp)
                </label>
                <FormattedNumberInput
                  id="settle-cash"
                  allowDecimal={false}
                  value={cashTendered}
                  onValueChange={setCashTendered}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 font-mono text-sm tabular-nums"
                />
                <div className="text-right font-mono text-xs font-semibold text-[var(--success-fg)] tabular-nums">
                  Kembalian: {formatIdr(scaledToWholeRupiahString(changeScaled))}
                </div>
              </div>
            ) : null}

            {order.status === "READY" && !requiresManual && amountScaled >= balanceScaled ? (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={completeIfPaid}
                  onChange={(e) => setCompleteIfPaid(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--primary)]"
                />
                Sekaligus serahkan &amp; selesaikan pesanan (atomik)
              </label>
            ) : null}

            {formErr ? <p className="text-xs font-medium text-[var(--danger-fg)]">{formErr}</p> : null}

            <div className="flex gap-2 pt-1">
              <ActionButton type="submit" disabled={busy || !pmId} className="flex-1">
                {busy
                  ? "Memproses..."
                  : requiresManual
                    ? "Catat Menunggu Verifikasi"
                    : completeIfPaid && order.status === "READY" && amountScaled >= balanceScaled
                      ? "Konfirmasi Lunas & Serahkan"
                      : "Simpan Pembayaran"}
              </ActionButton>
              <ActionButton type="button" variant="secondary" onClick={onCancel}>
                Batal
              </ActionButton>
            </div>
          </form>
        )}
      </div>
    </DetailDrawer>
  );
}
