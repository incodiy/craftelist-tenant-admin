"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  AlertTriangle,
  CheckCircle2,
  DetailDrawer,
  ErrorState,
  SkeletonBlock,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getShiftSummary, type CashierShift, type ShiftSummary } from "@/lib/f5-api";
import { formatDecimalRupiah, parseDecimalToScaled, roundScaledToRupiahInt } from "./pos-utils";

interface ShiftCloseModalProps {
  shift: CashierShift | null;
  auth: TenantAuthOptions | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: (actualCash: string, varianceReason?: string) => void;
}

export function ShiftCloseModal({
  shift,
  auth,
  busy,
  onClose,
  onConfirm,
}: ShiftCloseModalProps) {
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actualCash, setActualCash] = useState("");
  const [varianceReason, setVarianceReason] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!shift || !auth) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setLocalError(null);
    setVarianceReason("");
    getShiftSummary(auth, shift.id)
      .then((res) => {
        if (cancelled) return;
        setSummary(res.data);
        const expectedWhole = roundScaledToRupiahInt(parseDecimalToScaled(res.data.expected_cash));
        setActualCash(expectedWhole.toString());
      })
      .catch((err) => {
        if (cancelled) return;
        setSummary(null);
        setLoadError(err instanceof Error ? err.message : "Gagal memuat ekspektasi kas shift.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [shift, auth]);

  const expectedScaled = summary
    ? parseDecimalToScaled(summary.expected_cash)
    : shift
      ? parseDecimalToScaled(shift.opening_cash)
      : BigInt(0);
  const countedScaled = parseDecimalToScaled(actualCash || "0");
  const varianceScaled = countedScaled - expectedScaled;
  const varianceWhole = Number(roundScaledToRupiahInt(varianceScaled));
  const hasVariance = varianceWhole !== 0;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!actualCash.trim()) {
      setLocalError("Nominal uang fisik wajib diisi.");
      return;
    }
    if (hasVariance && !varianceReason.trim()) {
      setLocalError("Selisih uang fisik (variance ≠ 0) wajib disertai alasan (SP-08).");
      return;
    }
    setLocalError(null);
    onConfirm(actualCash.trim(), varianceReason.trim() || undefined);
  }

  return (
    <DetailDrawer
      open={Boolean(shift)}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-lg"
      title="Tutup Shift Kasir"
      subtitle={
        shift
          ? `${shift.outlet_name ?? "Outlet"} · Modal awal: ${formatDecimalRupiah(shift.opening_cash)}`
          : undefined
      }
    >
      {shift ? (
        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          {loading ? (
            <SkeletonBlock className="h-32 w-full rounded-xl" />
          ) : loadError ? (
            <ErrorState
              message={loadError}
              onRetry={() => {
                if (!auth) return;
                setLoading(true);
                setLoadError(null);
                getShiftSummary(auth, shift.id)
                  .then((res) => {
                    setSummary(res.data);
                    setActualCash(
                      roundScaledToRupiahInt(parseDecimalToScaled(res.data.expected_cash)).toString(),
                    );
                  })
                  .catch((err) =>
                    setLoadError(err instanceof Error ? err.message : "Gagal memuat ringkasan shift."),
                  )
                  .finally(() => setLoading(false));
              }}
            />
          ) : summary ? (
            <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="font-sans text-[var(--text-muted)]">Modal Awal Laci</span>
                <span>{formatDecimalRupiah(summary.shift.opening_cash)}</span>
              </div>
              <div className="flex justify-between text-[var(--success-fg)]">
                <span className="font-sans">+ Tunai Masuk ({summary.orders_count} order)</span>
                <span>+{formatDecimalRupiah(summary.cash_sales)}</span>
              </div>
              <div className="flex justify-between text-[var(--text-muted)]">
                <span className="font-sans">Non-Tunai (QRIS/Transfer)</span>
                <span>{formatDecimalRupiah(summary.non_cash_sales)}</span>
              </div>
              <div className="flex justify-between text-[var(--danger-fg)]">
                <span className="font-sans">− Refund Tunai Shift Ini</span>
                <span>−{formatDecimalRupiah(summary.cash_refunds)}</span>
              </div>
              <div className="flex justify-between border-t border-[var(--border)] pt-2 text-sm font-bold text-[var(--text)]">
                <span className="font-sans">Ekspektasi Kas Laci</span>
                <span>{formatDecimalRupiah(summary.expected_cash)}</span>
              </div>
            </div>
          ) : null}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text)]">Uang Fisik Dihitung (Rp) *</span>
            <FormattedNumberInput
              allowDecimal={false}
              required
              disabled={loading || Boolean(loadError)}
              value={actualCash}
              onValueChange={(raw) => {
                setActualCash(raw);
                setLocalError(null);
              }}
              placeholder="0"
              className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-base font-bold tabular-nums"
            />
          </label>

          {!loading && !loadError && summary ? (
            <div
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                hasVariance
                  ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                  : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {hasVariance ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                {hasVariance
                  ? varianceWhole > 0
                    ? "Kelebihan Kas (Over)"
                    : "Kekurangan Kas (Short)"
                  : "Kas Seimbang (Pas)"}
              </span>
              <span className="font-mono text-sm font-bold tabular-nums">
                {varianceWhole > 0 ? "+" : ""}
                {formatDecimalRupiah(String(varianceWhole))}
              </span>
            </div>
          ) : null}

          {hasVariance ? (
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--danger-fg)]">
                Alasan Selisih Wajib Diisi (SP-08) *
              </span>
              <input
                type="text"
                required
                value={varianceReason}
                onChange={(e) => {
                  setVarianceReason(e.target.value);
                  setLocalError(null);
                }}
                placeholder="Contoh: salah kembalian Rp 2.000 / uang receh kurang"
                className="min-h-10 w-full rounded-xl border border-[var(--danger)]/50 bg-[var(--surface)] px-3 text-xs"
              />
            </label>
          ) : null}

          {localError ? (
            <p className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--danger-fg)]">
              {localError}
            </p>
          ) : null}

          <div className="flex gap-2 pt-1">
            <ActionButton
              type="submit"
              disabled={busy || loading || Boolean(loadError)}
              className="flex-1"
            >
              {busy ? "Mengunci..." : "Kunci & Tutup Shift"}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={onClose}>
              Batal
            </ActionButton>
          </div>
        </form>
      ) : null}
    </DetailDrawer>
  );
}
