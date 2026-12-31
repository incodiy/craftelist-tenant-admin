"use client";

import { AlertTriangle, Check, ShieldAlert } from "@craftelist/ui/primitives";
import type { OrderRecord } from "@/lib/f5-api";
import {
  formatOrderDateTime,
  humanizeLabel,
  TERMINAL_ORDER_STATUSES,
  VOID_REASON_LABELS,
} from "./orderColumns";

const STEPS = [
  { key: "PENDING_PAYMENT", label: "Dibuat" },
  { key: "AWAITING_VERIFICATION", label: "Verifikasi" },
  { key: "CONFIRMED", label: "Dikonfirmasi" },
  { key: "IN_PRODUCTION", label: "Produksi" },
  { key: "READY", label: "Siap Ambil" },
  { key: "COMPLETED", label: "Selesai" },
] as const;

export function OrderLifecycleStepper({
  order,
  timeZone,
}: {
  order: OrderRecord;
  timeZone?: string;
}) {
  const isTerminal = TERMINAL_ORDER_STATUSES.includes(order.status);
  const currentIdx = STEPS.findIndex((s) => s.key === order.status);

  return (
    <div className="space-y-2.5">
      {order.offline_stock_conflict ? (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger-fg)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Konflik Stok Sinkronisasi POS Offline (SP-01)</p>
            <p className="mt-0.5 opacity-90">
              Pesanan ini disinkronkan saat lot fisik habis/bentrok. Segera lakukan rekonsiliasi stok atau void/refund sesuai kondisi barang.
            </p>
          </div>
        </div>
      ) : null}

      {isTerminal ? (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger-fg)]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-bold">
              Pesanan{" "}
              {order.status === "VOIDED"
                ? "Dibatalkan (Void)"
                : order.status === "REFUNDED"
                  ? "Dikembalikan (Refund)"
                  : "Kedaluwarsa (TTL Habis)"}
            </p>
            {order.void_reason_kind ? (
              <p>Alasan: {humanizeLabel(VOID_REASON_LABELS, order.void_reason_kind)}</p>
            ) : null}
            {order.voided_at ? (
              <p className="font-mono text-[11px] tabular-nums">
                Waktu Void: {formatOrderDateTime(order.voided_at, timeZone)}
              </p>
            ) : null}
            {order.refunded_at ? (
              <p className="font-mono text-[11px] tabular-nums">
                Waktu Refund: {formatOrderDateTime(order.refunded_at, timeZone)}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {STEPS.map((step, idx) => {
            const done = currentIdx > idx || (step.key === "COMPLETED" && order.status === "COMPLETED");
            const active = currentIdx === idx && order.status !== "COMPLETED";
            return (
              <div
                key={step.key}
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition ${
                  done
                    ? "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
                    : active
                      ? "border-[var(--primary)] bg-[var(--primary)]/12 text-[var(--primary)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)]/40 text-[var(--text-muted)]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                    done
                      ? "bg-[var(--success)] text-[var(--on-primary)]"
                      : active
                        ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                        : "bg-[var(--surface)] text-[var(--text-muted)]"
                  }`}
                >
                  {done ? <Check className="h-3 w-3" aria-hidden="true" /> : idx + 1}
                </span>
                <span className="truncate">{step.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
