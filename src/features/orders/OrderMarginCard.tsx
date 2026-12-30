"use client";

import { AlertTriangle, formatIdr, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { OrderRecord } from "@/lib/f5-api";
import { parseDecimalToScaled } from "@/features/pos/pos-utils";
import { scaledToWholeRupiahString } from "./orderColumns";

/**
 * Owner / Admin-Outlet exclusive Direct COGS & Gross Margin summary (`P1-9`).
 * Hidden completely when backend strips `total_direct_cogs_snapshot` for non-privileged roles.
 */
export function OrderMarginCard({ order }: { order: OrderRecord }) {
  if (order.total_direct_cogs_snapshot === undefined || order.total_direct_cogs_snapshot === null) {
    return null;
  }

  const subtotal = parseDecimalToScaled(order.subtotal_amount);
  const discount = parseDecimalToScaled(order.discount_amount);
  const netSales = subtotal - discount;
  const cogs = parseDecimalToScaled(order.total_direct_cogs_snapshot);
  const grossProfit = netSales - cogs;
  const marginPct = netSales > BigInt(0) ? Number((grossProfit * BigInt(1000)) / netSales) / 10 : 0;
  const isEroded = netSales > BigInt(0) && (grossProfit <= BigInt(0) || marginPct < 15);

  return (
    <SurfaceCard className="space-y-3 border-[var(--border)] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Margin Kotor Aktual (Owner)
        </h3>
        <StatusBadge
          label={isEroded ? "Margin Tipis (SP-06)" : "Sehat"}
          tone={isEroded ? "danger" : "success"}
          dot
        />
      </div>

      {isEroded ? (
        <div className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-bg)] p-2.5 text-[11px] text-[var(--danger-fg)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Margin di bawah ambang aman 15% atau rugi terhadap Direct COGS aktual.</span>
        </div>
      ) : null}

      <div className="space-y-1.5 font-mono text-xs tabular-nums">
        <div className="flex items-center justify-between">
          <span className="font-sans text-[var(--text-muted)]">Penjualan Bersih (Excl. Pajak/Ongkir)</span>
          <span className="font-semibold text-[var(--text)]">
            {formatIdr(scaledToWholeRupiahString(netSales))}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-sans text-[var(--text-muted)]">Direct COGS Aktual (FEFO)</span>
          <span className="font-semibold text-[var(--text)]">
            {formatIdr(order.total_direct_cogs_snapshot)}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-[var(--border)] pt-1.5">
          <span className="font-sans font-semibold text-[var(--text)]">Laba Kotor</span>
          <span
            className={`font-bold ${
              grossProfit < BigInt(0) ? "text-[var(--danger-fg)]" : "text-[var(--success-fg)]"
            }`}
          >
            {formatIdr(scaledToWholeRupiahString(grossProfit))} ({marginPct.toFixed(1)}%)
          </span>
        </div>
      </div>
    </SurfaceCard>
  );
}
