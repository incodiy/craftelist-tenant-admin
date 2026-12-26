"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  AlertTriangle,
  CraftSelect,
  DetailDrawer,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { PosPaymentMethodOption } from "@/lib/pos-api";
import {
  CHANNEL_TYPE_LABELS,
  ORDER_TYPE_LABELS,
  formatScaledRupiah,
  roundScaledToRupiahInt,
} from "./pos-utils";

export interface PosPaymentLineInput {
  paymentMethodId: string;
  paymentKind: "FULL" | "DEPOSIT_DP" | "BALANCE_SETTLEMENT";
  amount: string;
  paymentMethodName: string;
  staticQrisUrl?: string | null;
}

export function PosPaymentSheet({
  open,
  totalScaled,
  orderType,
  pendingOrderNo,
  completedPartsCount = 0,
  paymentMethods,
  busy,
  onCancel,
  onConfirm,
  onMethodPreviewChange,
}: {
  open: boolean;
  totalScaled: bigint;
  orderType: "WALK_IN" | "PRE_ORDER";
  pendingOrderNo: string | null;
  completedPartsCount?: number;
  paymentMethods: PosPaymentMethodOption[];
  busy: boolean;
  onCancel: () => void;
  onConfirm: (payments: PosPaymentLineInput[]) => void;
  onMethodPreviewChange?: (pm: PosPaymentMethodOption | null) => void;
}) {
  const activeMethods = paymentMethods.filter((pm) => pm.is_active !== false);
  const [pmId, setPmId] = useState(activeMethods[0]?.id ?? "");
  const [qrisBrokenUrl, setQrisBrokenUrl] = useState<string | null>(null);
  const [kind, setKind] = useState<"FULL" | "DEPOSIT_DP" | "SPLIT">(
    orderType === "PRE_ORDER" && !pendingOrderNo ? "DEPOSIT_DP" : "FULL",
  );
  const totalWhole = Number(roundScaledToRupiahInt(totalScaled));
  const [dpAmount, setDpAmount] = useState(String(Math.max(1, Math.round(totalWhole * 0.5))));
  const [cashTendered, setCashTendered] = useState(String(totalWhole));
  const [splitRows, setSplitRows] = useState<Array<{ pmId: string; amount: string }>>(() => [
    { pmId: activeMethods[0]?.id ?? "", amount: String(Math.floor(totalWhole / 2)) },
    { pmId: activeMethods[1]?.id ?? activeMethods[0]?.id ?? "", amount: String(totalWhole - Math.floor(totalWhole / 2)) },
  ]);

  const selectedPm = activeMethods.find((p) => p.id === pmId);
  useEffect(() => {
    if (!open) {
      onMethodPreviewChange?.(null);
      return;
    }
    onMethodPreviewChange?.(kind === "SPLIT" ? null : (selectedPm ?? null));
  }, [open, kind, selectedPm, onMethodPreviewChange]);
  const isCash = kind !== "SPLIT" && selectedPm?.channel_type === "CASH";
  const payableWhole = kind === "FULL" ? totalWhole : Math.max(0, Math.round(Number(dpAmount || 0)));
  const tenderedWhole = Math.max(0, Math.round(Number(cashTendered || 0)));
  const cashShortfall = isCash && tenderedWhole < payableWhole ? payableWhole - tenderedWhole : 0;
  const change = isCash ? Math.max(0, tenderedWhole - payableWhole) : 0;
  const invalidDp = kind === "DEPOSIT_DP" && (payableWhole < 1 || payableWhole > totalWhole);
  const splitSum = splitRows.reduce((acc, r) => acc + Math.max(0, Math.round(Number(r.amount || 0))), 0);
  const splitRemaining = totalWhole - splitSum;
  const splitInvalid =
    kind === "SPLIT" &&
    (splitRows.length < 2 || splitRemaining !== 0 || splitRows.some((r) => !r.pmId || Number(r.amount) <= 0));

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (kind === "SPLIT") {
      if (splitInvalid) return;
      onConfirm(
        splitRows.map((r, idx) => {
          const pm = activeMethods.find((p) => p.id === r.pmId);
          return {
            paymentMethodId: r.pmId,
            paymentKind: idx === 0 ? "DEPOSIT_DP" : "BALANCE_SETTLEMENT",
            amount: String(Math.round(Number(r.amount))),
            paymentMethodName: pm?.name ?? "",
            staticQrisUrl: pm?.static_qris_public_url ?? null,
          };
        }),
      );
      return;
    }
    if (!pmId || cashShortfall > 0 || invalidDp) return;
    onConfirm([
      {
        paymentMethodId: pmId,
        paymentKind: kind,
        amount: String(payableWhole),
        paymentMethodName: selectedPm?.name ?? "",
        staticQrisUrl: selectedPm?.static_qris_public_url ?? null,
      },
    ]);
  }

  return (
    <DetailDrawer
      open={open}
      onClose={onCancel}
      variant="modal"
      maxWidthClass="max-w-md"
      title={pendingOrderNo ? `Ulangi Pembayaran #${pendingOrderNo}` : "Konfirmasi Pembayaran"}
      subtitle="Nominal Lunas Penuh dikunci sesuai perhitungan server."
      badge={
        <StatusBadge
          label={ORDER_TYPE_LABELS[orderType] ?? orderType}
          tone={orderType === "PRE_ORDER" ? "warning" : "success"}
        />
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-3 text-center">
          <div className="text-xs text-[var(--text-muted)]">Total Tagihan</div>
          <div className="font-mono text-2xl font-bold text-[var(--text)] tabular-nums">
            {formatScaledRupiah(totalScaled)}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div className="flex gap-2">
            <ActionButton
              type="button"
              variant={kind === "FULL" ? "primary" : "secondary"}
              onClick={() => {
                setKind("FULL");
                setCashTendered(String(totalWhole));
              }}
              className="flex-1"
            >
              Lunas Penuh
            </ActionButton>
            {orderType === "PRE_ORDER" ? (
              <ActionButton
                type="button"
                variant={kind === "DEPOSIT_DP" ? "primary" : "secondary"}
                onClick={() => {
                  const half = Math.max(1, Math.round(totalWhole * 0.5));
                  setKind("DEPOSIT_DP");
                  setDpAmount(String(half));
                  setCashTendered(String(half));
                }}
                className="flex-1"
              >
                DP 50%
              </ActionButton>
            ) : null}
            {activeMethods.length >= 2 ? (
              <ActionButton
                type="button"
                variant={kind === "SPLIT" ? "primary" : "secondary"}
                onClick={() => setKind("SPLIT")}
                className="flex-1"
              >
                Split Bayar
              </ActionButton>
            ) : null}
          </div>

          {kind === "SPLIT" ? (
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
              {completedPartsCount > 0 ? (
                <p className="text-[11px] font-semibold text-[var(--success-fg)]">
                  {completedPartsCount} bagian pembayaran sudah masuk; mengulangi hanya memproses sisa bagian.
                </p>
              ) : null}
              {splitRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-[1.2fr_1fr_auto] items-end gap-2">
                  <CraftSelect
                    id={`split-pm-${idx}`}
                    label={`Metode #${idx + 1}`}
                    value={row.pmId}
                    onChange={(val) =>
                      setSplitRows((prev) => prev.map((r, i) => (i === idx ? { ...r, pmId: val } : r)))
                    }
                    options={activeMethods.map((pm) => ({ value: pm.id, label: pm.name }))}
                  />
                  <input
                    type="number"
                    min="1"
                    value={row.amount}
                    onChange={(e) =>
                      setSplitRows((prev) => prev.map((r, i) => (i === idx ? { ...r, amount: e.target.value } : r)))
                    }
                    className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums"
                  />
                  {splitRows.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => setSplitRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="min-h-10 rounded-lg border border-[var(--border)] px-2 text-xs text-[var(--danger-fg)]"
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              ))}
              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setSplitRows((prev) => [
                      ...prev,
                      { pmId: activeMethods[0]?.id ?? "", amount: String(Math.max(0, splitRemaining)) },
                    ])
                  }
                  className="font-semibold text-[var(--primary)] hover:underline"
                >
                  + Tambah Metode
                </button>
                <span className={`font-mono font-bold tabular-nums ${splitRemaining === 0 ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}`}>
                  {splitRemaining === 0 ? "Pas (Rp 0 sisa)" : `Selisih: Rp ${splitRemaining.toLocaleString("id-ID")}`}
                </span>
              </div>
            </div>
          ) : (
            <>
              <CraftSelect
            id="pos-payment-method"
            label="Metode Pembayaran"
            value={pmId}
            onChange={(nextId) => {
              setPmId(nextId);
              const nextPm = activeMethods.find((p) => p.id === nextId);
              if (nextPm?.channel_type === "CASH") {
                setCashTendered(String(payableWhole));
              }
            }}
            placeholder="Pilih metode pembayaran"
            options={activeMethods.map((pm) => ({
              value: pm.id,
              label: `${pm.name} (${CHANNEL_TYPE_LABELS[pm.channel_type] ?? pm.channel_type})`,
            }))}
          />

          {selectedPm?.channel_type === "STATIC_QRIS" ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-center">
              <div className="mb-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                Scan QRIS Statis Toko
              </div>
              {selectedPm.static_qris_public_url && qrisBrokenUrl !== selectedPm.static_qris_public_url ? (
                <img
                  src={selectedPm.static_qris_public_url}
                  alt={`QRIS ${selectedPm.name}`}
                  onError={() => setQrisBrokenUrl(selectedPm.static_qris_public_url ?? null)}
                  className="mx-auto h-44 w-44 rounded-lg border border-[var(--border)] bg-white object-contain p-1.5"
                />
              ) : (
                <div className="space-y-1.5 rounded-lg border border-[var(--warning)]/40 bg-[var(--warning-bg)] p-3 text-xs text-[var(--warning-fg)]">
                  <p className="font-semibold">Gambar QRIS tidak dapat dimuat.</p>
                  <Link
                    href="/masters?tab=payment-methods"
                    className="inline-block font-semibold underline"
                  >
                    Unggah ulang QRIS di Master Data › Metode Bayar →
                  </Link>
                </div>
              )}
            </div>
          ) : null}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--text)]">
              {kind === "FULL" ? "Nominal Lunas (Terkunci)" : "Nominal DP (Rp)"}
            </span>
            <input
              type="number"
              min="1"
              max={totalWhole}
              readOnly={kind === "FULL"}
              required
              value={kind === "FULL" ? String(totalWhole) : dpAmount}
              onChange={(e) => setDpAmount(e.target.value)}
              className={`min-h-10 w-full rounded-xl border border-[var(--border)] px-3 font-mono tabular-nums ${
                kind === "FULL" ? "bg-[var(--surface-elevated)] text-[var(--text-muted)]" : "bg-[var(--surface)]"
              }`}
            />
            {invalidDp ? (
              <p className="text-xs text-[var(--danger-fg)]">Nominal DP harus antara Rp 1 dan {formatScaledRupiah(totalScaled)}.</p>
            ) : null}
          </label>

          {isCash ? (
            <div className="space-y-1.5">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[var(--text)]">Uang Tunai Diterima (Rp)</span>
                <input
                  type="number"
                  min="0"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono tabular-nums"
                />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "Uang Pas", val: payableWhole },
                  { label: "+10rb", val: Math.ceil(payableWhole / 10000) * 10000 + 10000 },
                  { label: "+50rb", val: Math.ceil(payableWhole / 50000) * 50000 },
                  { label: "+100rb", val: Math.ceil(payableWhole / 100000) * 100000 },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => setCashTendered(String(q.val))}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-1 font-mono text-[11px] font-semibold hover:border-[var(--primary)]"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              {cashShortfall > 0 ? (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--danger-fg)]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Uang tunai kurang Rp {cashShortfall.toLocaleString("id-ID")}
                </div>
              ) : (
                <div className="text-right font-mono text-xs font-semibold text-[var(--success-fg)] tabular-nums">
                  Kembalian: Rp {change.toLocaleString("id-ID")}
                </div>
              )}
            </div>
          ) : null}
            </>
          )}

          <div className="flex gap-2 pt-1">
            <ActionButton
              type="submit"
              disabled={busy || (kind === "SPLIT" ? splitInvalid : !pmId || cashShortfall > 0 || invalidDp)}
              className="flex-1"
            >
              {busy ? "Memproses..." : "Selesaikan & Cetak"}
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
