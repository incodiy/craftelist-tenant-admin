"use client";

import { useQuery } from "@tanstack/react-query";
import { formatIdr, StatCard } from "@craftelist/ui/primitives";
import { useState } from "react";
import { getProfitAndLoss } from "../../lib/f7-api";
import { useTenantContextStore } from "../../stores/tenant-context";

function firstDayOfCurrentMonth(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

interface PnlRowProps {
  label: string;
  value: string;
  hint?: string;
  emphasis?: "normal" | "subtotal" | "total" | "minus" | "plus";
}

function PnlRow({ label, value, hint, emphasis = "normal" }: PnlRowProps) {
  const valClass =
    emphasis === "minus"
      ? "text-red-700 dark:text-red-400"
      : emphasis === "plus"
        ? "text-emerald-700 dark:text-emerald-400"
        : emphasis === "total"
          ? "text-lg font-bold text-[var(--color-espresso-ink)]"
          : emphasis === "subtotal"
            ? "font-semibold text-[var(--color-espresso-ink)]"
            : "text-[var(--color-espresso-ink)]";

  const rowBg =
    emphasis === "total"
      ? "bg-[var(--color-oven-peach)]/20 font-semibold"
      : emphasis === "subtotal"
        ? "bg-[var(--color-warm-linen)]/50"
        : "";

  return (
    <div className={`flex items-start justify-between gap-4 border-b border-[var(--color-border-subtle)] px-4 py-3 ${rowBg}`}>
      <div>
        <div className="text-sm text-[var(--color-espresso-ink)]">{label}</div>
        {hint ? <div className="text-xs text-[var(--color-espresso-muted)]">{hint}</div> : null}
      </div>
      <div className={`font-mono text-sm tabular-nums whitespace-nowrap ${valClass}`}>{value}</div>
    </div>
  );
}

export function PnlReportTab() {
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const [dateFrom, setDateFrom] = useState(firstDayOfCurrentMonth);
  const [dateTo, setDateTo] = useState(todayIso);

  const isOwner = activeRole === "OWNER";

  const pnlQuery = useQuery({
    queryKey: ["finance", "pnl", activeTenantId, dateFrom, dateTo],
    queryFn: () => getProfitAndLoss({ date_from: dateFrom, date_to: dateTo }),
    enabled: Boolean(activeTenantId && isOwner && dateFrom && dateTo),
  });

  if (!isOwner) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
        Laporan Laba Rugi (P&amp;L) dan ringkasan arus kas <strong>PRIBADI</strong> bersifat eksklusif untuk peran <strong>OWNER</strong>.
      </div>
    );
  }

  const data = pnlQuery.data?.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--color-espresso-muted)]">
            Dari Tanggal
          </label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-bg)] px-3 py-2 text-sm text-[var(--color-espresso-ink)]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--color-espresso-muted)]">
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-bg)] px-3 py-2 text-sm text-[var(--color-espresso-ink)]"
          />
        </div>
        <button
          type="button"
          onClick={() => void pnlQuery.refetch()}
          className="rounded-lg bg-[var(--color-oven-terracotta)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Muat Ulang
        </button>
      </div>

      {pnlQuery.isLoading ? (
        <div className="h-64 animate-pulse rounded-xl bg-[var(--color-warm-linen)]/60" />
      ) : pnlQuery.isError ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <div className="mb-2 font-medium">Gagal memuat Laporan Laba Rugi</div>
          <div className="mb-3">{pnlQuery.error instanceof Error ? pnlQuery.error.message : "Terjadi kesalahan jaringan."}</div>
          <button
            type="button"
            onClick={() => void pnlQuery.refetch()}
            className="rounded-lg border border-red-400 px-3 py-1.5 text-xs font-medium hover:bg-red-100 dark:hover:bg-red-900/40"
          >
            Coba Lagi
          </button>
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <StatCard label="Omzet Bersih" value={formatIdr(data.net_revenue)} />
            <StatCard label="Laba Kotor" value={formatIdr(data.gross_profit)} />
            <StatCard label="Laba Bersih Usaha" value={formatIdr(data.net_business_profit)} />
            <StatCard
              label="Kas PRIBADI (Terisolasi)"
              value={formatIdr(data.personal_cash_out)}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)]">
            <div className="border-b border-[var(--color-border-subtle)] px-4 py-3 text-sm font-semibold text-[var(--color-espresso-ink)]">
              Rincian Laba Rugi Bebas Double-Counting ({data.date_from} s.d. {data.date_to})
            </div>
            <PnlRow
              label="Omzet Pesanan Selesai (COMPLETED / REFUNDED)"
              hint="Diakui pada tanggal pesanan selesai/diserahkan (completed_at)"
              value={formatIdr(data.gross_revenue_completed)}
              emphasis="plus"
            />
            <PnlRow
              label="Retur / Refund (Contra-Revenue)"
              hint="Diakui pada tanggal uang dikembalikan (order_payments.paid_at)"
              value={`- ${formatIdr(data.refund_contra_revenue)}`}
              emphasis="minus"
            />
            <PnlRow
              label="Omzet Bersih (Net Revenue)"
              value={formatIdr(data.net_revenue)}
              emphasis="subtotal"
            />
            <PnlRow
              label="Direct COGS Aktual (FEFO Lot)"
              hint="Murni biaya bahan baku, modifier & kemasan aktual (bukan HPP simulasi)"
              value={`- ${formatIdr(data.direct_cogs_actual)}`}
              emphasis="minus"
            />
            <PnlRow
              label="Laba Kotor (Gross Profit)"
              value={formatIdr(data.gross_profit)}
              emphasis="subtotal"
            />
            <PnlRow
              label="Beban Operasional BISNIS Riil"
              hint="Gas, listrik, upah, kurir (tidak termasuk PRIBADI, OWNER_DRAW, SUPPLIER_PAYMENT, CAPEX)"
              value={`- ${formatIdr(data.business_operational_expense)}`}
              emphasis="minus"
            />
            <PnlRow
              label="Beban Waste / Spoilage"
              hint="Single-source: batch gagal (yield=0) + write-off lot kedaluwarsa"
              value={`- ${formatIdr(data.waste_spoilage_expense)}`}
              emphasis="minus"
            />
            <PnlRow
              label="Pendapatan Lain-Lain (DP Hangus)"
              hint="Titipan DP PO yang dibatalkan dengan status hangus"
              value={`+ ${formatIdr(data.dp_forfeit_other_income)}`}
              emphasis="plus"
            />
            <PnlRow
              label="Laba Bersih Usaha (Net Business Profit)"
              value={formatIdr(data.net_business_profit)}
              emphasis="total"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
              <div className="text-xs font-semibold uppercase tracking-wide opacity-80">
                Saldo Titipan DP Pre-Order (Liabilitas)
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                {formatIdr(data.po_deposit_liability_balance)}
              </div>
              <div className="mt-1 text-xs opacity-80">
                Belum diakui sebagai Omzet sampai pesanan PO selesai/diserahkan.
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <div className="text-xs font-semibold uppercase tracking-wide opacity-80">
                Pengeluaran Kas PRIBADI (Owner Draw)
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                {formatIdr(data.personal_cash_out)}
              </div>
              <div className="mt-1 text-xs opacity-80">
                Terisolasi penuh dari perhitungan Laba Bersih Usaha di atas.
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
