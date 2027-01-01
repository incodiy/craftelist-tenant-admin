"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  DetailDrawer,
  FeedbackBanner,
  formatIdr,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import {
  recordSupplierPayment,
  type BasicRefItem,
  type SupplierPayableDto,
} from "@/lib/f6a-api";
import { compareDecimalStringsSafe, type FeedbackState } from "./inventory-labels";

interface PayablePaymentDrawerProps {
  payable: SupplierPayableDto | null;
  paymentMethods: BasicRefItem[];
  initialAmount?: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function PayablePaymentDrawer({
  payable,
  paymentMethods,
  initialAmount,
  onClose,
  onSuccess,
}: PayablePaymentDrawerProps) {
  const qc = useQueryClient();
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    if (!payable) return;
    setAmount(initialAmount ?? payable.balance_due);
    setPaymentMethodId("");
    setNotes("");
    setConfirmOpen(false);
    setFeedback(null);
  }, [payable, initialAmount]);

  const payMut = useMutation({
    mutationFn: () =>
      recordSupplierPayment(payable!.purchase_order_id, {
        payment_method_id: paymentMethodId,
        amount: amount.trim(),
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      setConfirmOpen(false);
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "purchases"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "purchases-summary"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "purchase-detail"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
      onSuccess("Pembayaran hutang supplier berhasil dicatat ke buku kas.");
      onClose();
    },
    onError: (err) => {
      setConfirmOpen(false);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mencatat pembayaran supplier.",
      });
    },
  });

  function handleValidate(e: FormEvent) {
    e.preventDefault();
    if (!payable) return;
    setFeedback(null);
    if (!paymentMethodId || !amount.trim() || compareDecimalStringsSafe(amount, "0") <= 0) {
      setFeedback({ kind: "error", text: "Metode pembayaran dan nominal valid wajib diisi." });
      return;
    }
    if (compareDecimalStringsSafe(amount, payable.balance_due) > 0) {
      setFeedback({
        kind: "error",
        text: `Nominal pembayaran tidak boleh melebihi sisa hutang (${formatIdr(payable.balance_due)}).`,
      });
      return;
    }
    setConfirmOpen(true);
  }

  return (
    <>
      <DetailDrawer
        open={Boolean(payable)}
        onClose={onClose}
        title={payable ? `Bayar Hutang ${payable.po_number}` : "Bayar Hutang Supplier"}
        subtitle={
          payable
            ? `${payable.supplier_name} — sisa ${formatIdr(payable.balance_due)}`
            : undefined
        }
        maxWidthClass="max-w-lg"
        footer={
          <>
            <ActionButton
              type="submit"
              form="payable-payment-form"
              disabled={payMut.isPending}
            >
              Simpan Pembayaran
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={onClose}>
              Batal
            </ActionButton>
          </>
        }
      >
        {payable ? (
          <form id="payable-payment-form" onSubmit={handleValidate} className="space-y-4">
            <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
            <CraftSelect
              id="payable-pm-drawer"
              label="Metode Pembayaran"
              value={paymentMethodId}
              onChange={setPaymentMethodId}
              placeholder="Pilih metode pembayaran aktif"
              options={paymentMethods
                .filter((pm) => pm.is_active !== false)
                .map((pm) => ({ value: pm.id, label: pm.name }))}
            />
            <div className="space-y-1.5">
              <label htmlFor="payable-amount-drawer" className="block text-xs font-semibold text-[var(--text)]">
                Nominal Bayar (Rp)
              </label>
              <FormattedNumberInput
                id="payable-amount-drawer"
                value={amount}
                onValueChange={setAmount}
                allowDecimal
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="payable-notes-drawer" className="block text-xs font-semibold text-[var(--text)]">
                Catatan (opsional)
              </label>
              <input
                id="payable-notes-drawer"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="No. referensi transfer"
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              />
            </div>
          </form>
        ) : null}
      </DetailDrawer>

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Pembayaran Supplier?"
        description={
          payable
            ? `Pembayaran sebesar ${formatIdr(amount)} untuk ${payable.po_number} akan memotong buku kas bisnis.`
            : ""
        }
        confirmLabel="Ya, Bayar Sekarang"
        loading={payMut.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => payMut.mutate()}
      />
    </>
  );
}
