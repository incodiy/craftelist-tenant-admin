"use client";

import {
  AlertTriangle,
  InfoTooltip,
  Package,
  ReceiptText,
  StatusBadge,
  Store,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import type { OwnerCockpitData } from "@/lib/cockpit-api";
import {
  formatDateId,
  formatRpCompact,
  formatRpExact,
  LOT_HEALTH_META,
  ORDER_STATUS_LABELS,
  toNum,
} from "./cockpit-utils";

export interface CockpitOperationalPulseProps {
  data: OwnerCockpitData;
  selectedOutletId: string;
  onSelectOutlet: (outletId: string) => void;
  onSelectPoStatus: (status: string) => void;
}

export function CockpitOperationalPulse({
  data,
  selectedOutletId,
  onSelectOutlet,
  onSelectPoStatus,
}: CockpitOperationalPulseProps) {
  const maxPoCount = Math.max(...data.po_pipeline.map((s) => s.orders_count), 1);
  const totalPoActive = data.po_pipeline.reduce((a, s) => a + s.orders_count, 0);

  const totalLotCount = data.lot_health.reduce((a, s) => a + s.lots_count, 0);
  const totalStockValue = data.lot_health.reduce((a, s) => a + toNum(s.stock_value), 0);

  const maxOutletRev = Math.max(...data.outlets.map((o) => toNum(o.period_revenue)), 1);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* 1. Radar Pre-Order */}
      <SurfaceCard className="min-w-0 space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ReceiptText className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-bold text-[var(--text)]">Radar Pre-Order</h2>
            <InfoTooltip
              title="Funnel Status PO Aktif"
              content="Klik salah satu tahap untuk langsung memfilter tabel pesanan di bawah sesuai status PO, termasuk memantau pickup yang melewati jadwal."
            />
          </div>
          <StatusBadge label={`${totalPoActive} aktif`} tone={totalPoActive > 0 ? "info" : "neutral"} />
        </div>

        <ul className="space-y-2">
          {data.po_pipeline.map((st) => {
            const widthPct = st.orders_count > 0 ? Math.max((st.orders_count / maxPoCount) * 100, 12) : 0;
            const barColor =
              st.status === "AWAITING_VERIFICATION"
                ? "bg-[var(--danger)]"
                : st.status === "PENDING_PAYMENT"
                  ? "bg-[var(--warning)]"
                  : st.status === "READY"
                    ? "bg-[var(--success)]"
                    : "bg-[var(--info)]";
            return (
              <li key={st.status}>
                <button
                  type="button"
                  onClick={() => onSelectPoStatus(st.status)}
                  className="group w-full rounded-xl border border-transparent bg-[var(--surface-elevated)]/55 p-2 text-left transition hover:border-[var(--primary)]/50"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-[var(--text)]">
                      {ORDER_STATUS_LABELS[st.status] ?? st.status}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] tabular-nums">
                      {st.overdue_pickup_count > 0 ? (
                        <span className="rounded bg-[var(--danger-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--danger-fg)]">
                          {st.overdue_pickup_count} lewat
                        </span>
                      ) : null}
                      <strong className="text-[var(--text)]">{st.orders_count}</strong>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                    <span>Total {formatRpCompact(st.total_amount)}</span>
                    <span>Sisa {formatRpCompact(st.receivable_amount)}</span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </SurfaceCard>

      {/* 2. Kesehatan Lot FEFO & Hutang Supplier */}
      <SurfaceCard className="flex min-w-0 flex-col justify-between gap-3 p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Package className="h-4 w-4 text-[var(--primary)]" />
              <h2 className="text-sm font-bold text-[var(--text)]">Kesehatan Lot FEFO</h2>
            </div>
            <Link href="/inventory?tab=lots" className="text-[11px] font-semibold text-[var(--primary)] hover:underline">
              Kelola →
            </Link>
          </div>

          <div>
            <p className="text-[11px] text-[var(--text-muted)]">Total Nilai Persediaan Aktif</p>
            <p className="font-mono text-xl font-bold tabular-nums text-[var(--text)]">
              {formatRpExact(totalStockValue)}
            </p>
            <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
              {data.lot_health.map((seg) => {
                const pct = totalLotCount > 0 ? (seg.lots_count / totalLotCount) * 100 : 0;
                if (pct <= 0) return null;
                const meta = LOT_HEALTH_META[seg.status] ?? LOT_HEALTH_META.HEALTHY;
                return (
                  <Link
                    key={seg.status}
                    href={meta.href}
                    style={{ width: `${Math.max(pct, 4)}%`, backgroundColor: meta.color }}
                    title={`${meta.label}: ${seg.lots_count} lot (${formatRpExact(seg.stock_value)})`}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {data.lot_health.map((seg) => {
              const meta = LOT_HEALTH_META[seg.status] ?? LOT_HEALTH_META.HEALTHY;
              return (
                <Link
                  key={seg.status}
                  href={meta.href}
                  className="rounded-xl border border-[var(--border)]/70 bg-[var(--surface-elevated)]/45 p-2 text-xs transition hover:border-[var(--primary)]/50"
                >
                  <span className="flex items-center gap-1.5 text-[10px] font-medium text-[var(--text-muted)]">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
                    {meta.label}
                  </span>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                    {seg.lots_count} lot
                  </p>
                  <p className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                    {formatRpCompact(seg.stock_value)}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 border-t border-[var(--border)]/60 pt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">Antrean Dapur</span>
            <Link href="/production" className="font-mono font-semibold tabular-nums text-[var(--text)] hover:text-[var(--primary)] hover:underline">
              {data.production_summary.planned_count} rencana · {data.production_summary.in_progress_count} proses
            </Link>
          </div>
          {data.next_payable_due ? (
            <Link
              href="/inventory?tab=payables"
              className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition hover:border-[var(--primary)]/50 ${
                data.next_payable_due.is_overdue
                  ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/50"
                  : "border-[var(--border)] bg-[var(--surface-elevated)]/50"
              }`}
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1 truncate font-semibold text-[var(--text)]">
                  {data.next_payable_due.is_overdue ? (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--danger-fg)]" />
                  ) : null}
                  {data.next_payable_due.po_number} · {data.next_payable_due.supplier_name}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  Tempo: {formatDateId(data.next_payable_due.due_date)} ({data.next_payable_due.unpaid_count} nota)
                </p>
              </div>
              <span className="shrink-0 font-mono font-bold tabular-nums text-[var(--text)]">
                {formatRpCompact(data.supplier_payables_due)}
              </span>
            </Link>
          ) : (
            <p className="text-[11px] text-[var(--success-fg)]">Tidak ada hutang supplier jatuh tempo.</p>
          )}
        </div>
      </SurfaceCard>

      {/* 3. Perbandingan Cabang (Clickable Cross-Filter) */}
      <SurfaceCard className="min-w-0 space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Store className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-bold text-[var(--text)]">Perbandingan Cabang</h2>
            <InfoTooltip
              title="Filter Global Satu Klik"
              content="Klik kartu cabang untuk langsung menyaring seluruh KPI, grafik, Top SKU, alert, dan tabel transaksi ke cabang tersebut."
            />
          </div>
          {selectedOutletId ? (
            <button
              type="button"
              onClick={() => onSelectOutlet("")}
              className="text-[11px] font-semibold text-[var(--primary)] hover:underline"
            >
              Semua Cabang
            </button>
          ) : null}
        </div>

        <ul className="space-y-2.5">
          {data.outlets.map((o) => {
            const active = selectedOutletId === o.outlet_id;
            const sharePct = Math.round((toNum(o.period_revenue) / maxOutletRev) * 100);
            return (
              <li key={o.outlet_id}>
                <button
                  type="button"
                  onClick={() => onSelectOutlet(active ? "" : o.outlet_id)}
                  aria-pressed={active}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)]/10 shadow-sm"
                      : "border-[var(--border)]/80 bg-[var(--surface-elevated)]/45 hover:border-[var(--primary)]/45"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--text)]">{o.outlet_name}</p>
                      <p className="font-mono text-[10px] text-[var(--text-muted)]">{o.outlet_code}</p>
                    </div>
                    <StatusBadge label={o.is_open ? "Buka" : "Tutup"} tone={o.is_open ? "success" : "neutral"} />
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                    <span className="text-sm font-bold text-[var(--text)]">
                      {formatRpExact(o.period_revenue)}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {o.period_orders_count} order
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                    <div
                      className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                      style={{ width: `${toNum(o.period_revenue) > 0 ? Math.max(sharePct, 6) : 0}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                    <span>Shift aktif: <strong className="font-mono text-[var(--text)]">{o.active_shifts_count}</strong></span>
                    <span>Piutang PO: <strong className="font-mono text-[var(--text)]">{formatRpCompact(o.po_receivables)}</strong></span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </SurfaceCard>
    </div>
  );
}
