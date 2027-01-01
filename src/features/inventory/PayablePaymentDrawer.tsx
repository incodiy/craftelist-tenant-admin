"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CraftSingleImageUpload } from "@craftelist/ui/media";
import {
  ActionButton,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
  DetailDrawer,
  FeedbackBanner,
  formatIdr,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { recordSupplierPayment, type BasicRefItem, type SupplierPayableDto } from "@/lib/f6a-api";
import { uploadPaymentProofToStorage } from "@/lib/payables-ar-api";
import {
  computePresetAmount,
  describeCashPnlImpact,
  toJakartaNoonIso,
} from "@/lib/payables-ar-utils";
import { compareDecimalStringsSafe, type FeedbackState } from "./inventory-labels";

const PROOF_MIMES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];

interface PayablePaymentDrawerProps {
  payable: SupplierPayableDto | null;
  paymentMethods: BasicRefItem[];
  initialAmount?: string;
  todayIso?: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function PayablePaymentDrawer({
  payable,
  paymentMethods,
  initialAmount,
  todayIso,
  onClose,
  onSuccess,
}: PayablePaymentDrawerProps) {
  const qc = useQueryClient();
  const idemKeyRef = useRef<string>("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [amount, setAmount] = useState("");
  const [paidDate, setPaidDate] = useState("");
  const [proofAssetId, setProofAssetId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    if (!payable) return;
    // Pin idempotency key per PO session so retries on network timeout never double-pay.
    idemKeyRef.current = `sup-pay-${crypto.randomUUID()}`;
    setAmount(initialAmount ?? payable.balance_due);
    setPaymentMethodId("");
    setPaidDate(todayIso ?? "");
    setProofAssetId(null);
    setNotes("");
    setConfirmOpen(false);
    setFeedback(null);
  }, [payable, initialAmount, todayIso]);

  const impact = describeCashPnlImpact("AP");

  const payMut = useMutation({
    mutationFn: () =>
      recordSupplierPayment(
        payable!.purchase_order_id,
        {
          payment_method_id: paymentMethodId,
          amount: amount.trim(),
          paid_at: paidDate ? toJakartaNoonIso(paidDate) : undefined,
          proof_asset_id: proofAssetId,
          notes: notes.trim() || null,
        },
        idemKeyRef.current,
      ),
    onSuccess: () => {
      idemKeyRef.current = "";
      setConfirmOpen(false);
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["payables-ar"] });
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
          payable ? `${payable.supplier_name} — sisa ${formatIdr(payable.balance_due)}` : undefined
        }
        maxWidthClass="max-w-lg"
        footer={
          <>
            <ActionButton type="submit" form="payable-payment-form" disabled={payMut.isPending}>
              {payMut.isPending ? "Menyimpan..." : "Simpan Pembayaran"}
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

            <div className="space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/35 p-3 text-[11px] text-[var(--text-muted)]">
              <p><strong className="text-[var(--text)]">Dampak Kas:</strong> {impact.cashImpact}</p>
              <p><strong className="text-[var(--text)]">Dampak P&amp;L:</strong> {impact.pnlImpact}</p>
              <p>{impact.glNote}</p>
            </div>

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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="payable-amount-drawer" className="text-xs font-semibold text-[var(--text)]">
                  Nominal Bayar (Rp)
                </label>
                <div className="flex items-center gap-1">
                  {([25, 50, 100] as const).map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setAmount(computePresetAmount(payable.balance_due, pct))}
                      className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] transition hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
                    >
                      {pct === 100 ? "Lunas" : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>
              <FormattedNumberInput
                id="payable-amount-drawer"
                value={amount}
                onValueChange={setAmount}
                allowDecimal
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="payable-paid-date" className="block text-xs font-semibold text-[var(--text)]">
                Tanggal Pembayaran
              </label>
              <CraftDateInput
                id="payable-paid-date"
                ariaLabel="Tanggal Pembayaran"
                value={paidDate}
                max={todayIso || undefined}
                onChange={setPaidDate}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="payable-notes-drawer" className="block text-xs font-semibold text-[var(--text)]">
                Catatan / No. Referensi (opsional)
              </label>
              <input
                id="payable-notes-drawer"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="No. referensi transfer bank"
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              />
            </div>

            <CraftSingleImageUpload
              visibility="private_assets"
              valueLabel="Bukti Transfer Privat (opsional)"
              helperText="Format JPEG, PNG, WebP, atau PDF maks. 5 MB. Disimpan terisolasi (signed URL ≤ 5 menit)."
              maxFileSizeMB={5}
              allowedMimeTypes={PROOF_MIMES}
              stripExif={false}
              optimizeWebP={false}
              enableImageStudio={false}
              disabled={payMut.isPending}
              onUpload={async (file) => {
                const res = await uploadPaymentProofToStorage(file);
                return { id: res.assetId, url: "", title: file.name, mimeType: file.type, sizeBytes: file.size };
              }}
              onUploaded={(res) => setProofAssetId(res.id)}
              onRemove={() => setProofAssetId(null)}
            />
          </form>
        ) : null}
      </DetailDrawer>

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Pembayaran Supplier?"
        description={
          payable
            ? `Pembayaran sebesar ${formatIdr(amount)} untuk ${payable.po_number} akan dicatat append-only ke buku kas bisnis.`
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
