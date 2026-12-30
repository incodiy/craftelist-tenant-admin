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
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { PosPaymentMethodOption } from "@/lib/pos-api";
import {
  CHANNEL_TYPE_LABELS,
  ORDER_TYPE_LABELS,
  buildUniqueQuickCashOptions,
  formatScaledRupiah,
  roundScaledToRupiahInt,
} from "./pos-utils";

const GATEWAY_AUTO_CHANNELS = new Set(["DYNAMIC_QRIS", "VIRTUAL_ACCOUNT", "EWALLET"]);

export interface ConfirmedPaymentLeg {
  paymentMethodId: string;
  paymentKind: "FULL" | "DEPOSIT_DP" | "BALANCE_SETTLEMENT";
  amount: string;
  paymentMethodName: string;
  staticQrisUrl?: string | null;
  counterConfirmed?: boolean;
}

interface PosPaymentSheetProps {
  open: boolean;
  totalScaled: bigint;
  orderType: "WALK_IN" | "PRE_ORDER";
  pendingOrderNo?: string | null;
  completedPartsCount?: number;
  paymentMethods: PosPaymentMethodOption[];
  busy: boolean;
  onCancel: () => void;
  onMethodPreviewChange?: (pm: PosPaymentMethodOption | null) => void;
  onConfirm: (payments: ConfirmedPaymentLeg[]) => void;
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
  onMethodPreviewChange,
  onConfirm,
}: PosPaymentSheetProps) {
  // P0-1: Exclude inactive methods and automated gateway channels from manual cashier recording.
  const activeMethods = paymentMethods.filter(
    (p) => p.is_active && !GATEWAY_AUTO_CHANNELS.has(p.channel_type),
  );
  const totalWhole = Number(roundScaledToRupiahInt(totalScaled));
  const [kind, setKind] = useState<"FULL" | "DEPOSIT_DP" | "SPLIT">("FULL");
  const [pmId, setPmId] = useState(activeMethods[0]?.id ?? "");
  const [dpAmount, setDpAmount] = useState(() => String(Math.max(1, Math.round(totalWhole * 0.5))));
  const [cashTendered, setCashTendered] = useState(String(totalWhole));
  const [qrisBrokenUrl, setQrisBrokenUrl] = useState<string | null>(null);
  const [counterConfirmed, setCounterConfirmed] = useState(true);
  const [splitRows, setSplitRows] = useState<Array<{ pmId: string; amount: string; confirmed: boolean }>>(() => [
    { pmId: activeMethods[0]?.id ?? "", amount: String(Math.round(totalWhole * 0.5)), confirmed: true },
    { pmId: activeMethods[1]?.id ?? activeMethods[0]?.id ?? "", amount: String(totalWhole - Math.round(totalWhole * 0.5)), confirmed: true },
  ]);

  useEffect(() => {
    if (!activeMethods.some((m) => m.id === pmId)) {
      setPmId(activeMethods[0]?.id ?? "");
    }
  }, [activeMethods, pmId]);

  const selectedPm = activeMethods.find((p) => p.id === pmId);

  useEffect(() => {
    if (!open || !onMethodPreviewChange) return;
    onMethodPreviewChange(kind === "SPLIT" ? null : (selectedPm ?? null));
  }, [open, kind, selectedPm, onMethodPreviewChange]);

  const isCash = selectedPm?.channel_type === "CASH";
  const isStaticQris = selectedPm?.channel_type === "STATIC_QRIS";
  const payableWhole =
    kind === "FULL" ? totalWhole : Math.max(0, Math.round(Number(dpAmount || 0)));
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
        splitRows.map((r) => {
          const pm = activeMethods.find((p) => p.id === r.pmId);
          const isQris = pm?.channel_type === "STATIC_QRIS";
          return {
            paymentMethodId: r.pmId,
            // P0-2: WALK_IN never sends DEPOSIT_DP; split legs use BALANCE_SETTLEMENT cleanly.
            paymentKind: "BALANCE_SETTLEMENT",
            amount: String(Math.round(Number(r.amount))),
            paymentMethodName: pm?.name ?? "",
            staticQrisUrl: pm?.static_qris_public_url ?? null,
            counterConfirmed: isQris ? r.confirmed : undefined,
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
        counterConfirmed: isStaticQris ? counterConfirmed : undefined,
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

          {activeMethods.length === 0 ? (
            <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)] p-3 text-xs text-[var(--warning-fg)]">
              Belum ada metode pembayaran manual/kasir aktif (Tunai, QRIS Statis, atau Transfer). Atur di{" "}
              <Link href="/masters?tab=payment-methods" className="font-semibold underline">
                Master Data › Metode Bayar →
              </Link>
            </div>
          ) : kind === "SPLIT" ? (
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                Bagi pembayaran ke beberapa metode ({orderType === "WALK_IN" ? "Pelunasan Split" : "Split Settlement"}):
              </div>
              {splitRows.map((row, idx) => {
                const rowPm = activeMethods.find((m) => m.id === row.pmId);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="grid grid-cols-[1fr_115px_auto] items-center gap-2">
                      <CraftSelect
                        value={row.pmId}
                        onChange={(val) =>
                          setSplitRows((prev) => prev.map((r, i) => (i === idx ? { ...r, pmId: val } : r)))
                        }
                        options={activeMethods.map((pm) => ({ value: pm.id, label: pm.name }))}
                      />
                      <FormattedNumberInput
                        allowDecimal={false}
                        value={row.amount}
                        onValueChange={(raw) =>
                          setSplitRows((prev) => prev.map((r, i) => (i === idx ? { ...r, amount: raw } : r)))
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
                    {rowPm?.channel_type === "STATIC_QRIS" ? (
                      <label className="flex items-center gap-1.5 pl-1 text-[11px] text-[var(--text-muted)]">
                        <input
                          type="checkbox"
                          checked={row.confirmed}
                          onChange={(e) =>
                            setSplitRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, confirmed: e.target.checked } : r)),
                            )
                          }
                          className="h-3.5 w-3.5 accent-[var(--primary)]"
                        />
                        Dana QRIS sudah masuk &amp; dicek kasir (tampil di Antrian TV)
                      </label>
                    ) : null}
                  </div>
                );
              })}
              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setSplitRows((prev) => [
                      ...prev,
                      { pmId: activeMethods[0]?.id ?? "", amount: String(Math.max(0, splitRemaining)), confirmed: true },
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
                placeholder="Pilih metode bayar..."
                options={activeMethods.map((pm) => ({
                  value: pm.id,
                  label: `${pm.name} (${CHANNEL_TYPE_LABELS[pm.channel_type] ?? pm.channel_type})`,
                }))}
              />

              {isStaticQris ? (
                <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-center">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">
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
                      <Link href="/masters?tab=payment-methods" className="inline-block font-semibold underline">
                        Unggah ulang QRIS di Master Data › Metode Bayar →
                      </Link>
                    </div>
                  )}
                  <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-2 text-left text-[11px]">
                    <input
                      type="checkbox"
                      checked={counterConfirmed}
                      onChange={(e) => setCounterConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                    />
                    <span className="text-[var(--text)]">
                      <strong>Dana QRIS sudah masuk &amp; dicek di meja kasir.</strong>{" "}
                      <span className="text-[var(--text-muted)]">
                        Mencatat jejak audit &amp; langsung menampilkan pesanan di Antrian TV.
                      </span>
                    </span>
                  </label>
                </div>
              ) : null}

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[var(--text)]">
                  {kind === "FULL" ? "Nominal Lunas (Terkunci)" : "Nominal DP (Rp)"}
                </span>
                <FormattedNumberInput
                  allowDecimal={false}
                  readOnly={kind === "FULL"}
                  required
                  value={kind === "FULL" ? String(totalWhole) : dpAmount}
                  onValueChange={setDpAmount}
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
                    <FormattedNumberInput
                      allowDecimal={false}
                      value={cashTendered}
                      onValueChange={setCashTendered}
                      className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono tabular-nums"
                    />
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {buildUniqueQuickCashOptions(payableWhole).map((q) => (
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

          {completedPartsCount > 0 ? (
            <p className="text-[11px] text-[var(--success-fg)]">
              {completedPartsCount} bagian pembayaran sudah tercatat — lanjutkan sisa tagihan.
            </p>
          ) : null}

          <div className="flex gap-2 pt-2">
            <ActionButton
              type="submit"
              disabled={busy || activeMethods.length === 0 || splitInvalid || cashShortfall > 0 || invalidDp}
              className="min-h-11 flex-1"
            >
              {busy ? "Memproses..." : pendingOrderNo ? "Ulangi Pembayaran" : "Konfirmasi Bayar"}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={onCancel} className="min-h-11">
              Batal
            </ActionButton>
          </div>
        </form>
      </div>
    </DetailDrawer>
  );
}
