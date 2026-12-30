"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ActionButton,
  Clock,
  CraftDateInput,
  ErrorState,
  Flame,
  formatIdr,
  ReceiptText,
  SkeletonBlock,
  StatCard,
  SurfaceCard,
  Wallet,
} from "@craftelist/ui/primitives";
import { useState } from "react";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { getLocalMonthStartIso, getLocalTodayIso } from "@/lib/date-utils";
import { getProfitAndLoss } from "../../lib/f7-api";
import { useTenantContextStore } from "../../stores/tenant-context";

function firstDayOfCurrentMonth(): string {
  return getLocalMonthStartIso();
}

function todayIso(): string {
  return getLocalTodayIso();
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
      ? "text-[var(--danger-fg)]"
      : emphasis === "plus"
        ? "text-[var(--success-fg)]"
        : emphasis === "total"
          ? "text-lg font-bold text-[var(--text)]"
          : emphasis === "subtotal"
            ? "font-bold text-[var(--text)]"
            : "text-[var(--text)]";

  const rowBg =
    emphasis === "total"
      ? "bg-[color-mix(in_srgb,var(--primary)_9%,var(--surface))] font-semibold"
      : emphasis === "subtotal"
        ? "bg-[var(--surface-elevated)]/60"
        : "hover:bg-[var(--surface-elevated)]/35";

  return (
    <div className={`flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-3.5 transition-colors last:border-b-0 ${rowBg}`}>
      <div>
        <div className={`text-sm ${emphasis === "subtotal" || emphasis === "total" ? "font-bold" : "font-medium"} text-[var(--text)]`}>
          {label}
        </div>
        {hint ? <div className="mt-0.5 text-xs text-[var(--text-muted)]">{hint}</div> : null}
      </div>
      <div className={`whitespace-nowrap font-mono text-sm tabular-nums ${valClass}`}>{value}</div>
    </div>
  );
}

export function PnlReportTab() {
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const [dateFrom, setDateFrom] = useState(firstDayOfCurrentMonth);
  const [dateTo, setDateTo] = useState(todayIso);

  const isOwner = activeRole === "OWNER";

  const pnlQuery = useQuery({
    queryKey: ["finance", "pnl", activeTenantId, activeOutletId ?? "all", dateFrom, dateTo],
    queryFn: () =>
      getProfitAndLoss({
        date_from: dateFrom,
        date_to: dateTo,
        outlet_id: outletIdParam,
      }),
    enabled: Boolean(activeTenantId && isOwner && dateFrom && dateTo),
  });

  if (!isOwner) {
    return (
      <SurfaceCard className="border-[var(--warning)]/40 bg-[var(--warning-bg)]/40 p-5 text-sm text-[var(--warning-fg)]">
        Laporan Laba Rugi dan ringkasan arus kas pribadi hanya dapat diakses oleh <strong>Pemilik Usaha</strong>.
      </SurfaceCard>
    );
  }

  const data = pnlQuery.data?.data;
  const netPositive = data ? Number(data.net_business_profit ?? 0) >= 0 : true;

  return (
    <div className="space-y-5">
      <SurfaceCard className="flex flex-wrap items-end justify-between gap-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <label htmlFor="pnl-from" className="block text-xs font-semibold text-[var(--text)]">
              Dari Tanggal
            </label>
            <CraftDateInput
              id="pnl-from"
              ariaLabel="Dari Tanggal"
              value={dateFrom}
              max={dateTo}
              allowClear={false}
              onChange={setDateFrom}
              className="w-40"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pnl-to" className="block text-xs font-semibold text-[var(--text)]">
              Sampai Tanggal
            </label>
            <CraftDateInput
              id="pnl-to"
              ariaLabel="Sampai Tanggal"
              value={dateTo}
              min={dateFrom}
              allowClear={false}
              onChange={setDateTo}
              className="w-40"
            />
          </div>
        </div>
        <ActionButton
          type="button"
          onClick={() => void pnlQuery.refetch()}
          className="min-h-10 px-5"
        >
          Muat Ulang Laporan
        </ActionButton>
      </SurfaceCard>

      {pnlQuery.isLoading ? (
        <SkeletonBlock className="h-64 w-full" />
      ) : pnlQuery.isError ? (
        <ErrorState
          message={pnlQuery.error instanceof Error ? pnlQuery.error.message : "Gagal memuat Laporan Laba Rugi."}
          onRetry={() => void pnlQuery.refetch()}
        />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Omzet Bersih"
              value={formatIdr(data.net_revenue)}
              subtitle="Setelah dikurangi retur & refund"
              icon={<ReceiptText className="h-4 w-4" />}
              tone="info"
            />
            <StatCard
              label="Laba Kotor"
              value={formatIdr(data.gross_profit)}
              subtitle="Omzet bersih dikurangi biaya bahan"
              icon={<Flame className="h-4 w-4" />}
              tone="success"
            />
            <StatCard
              label="Laba Bersih Usaha"
              value={formatIdr(data.net_business_profit)}
              subtitle={netPositive ? "Performa usaha positif" : "Beban usaha melebihi omzet"}
              icon={<Wallet className="h-4 w-4" />}
              tone={netPositive ? "primary" : "danger"}
            />
            <StatCard
              label="Kas Pribadi (Terisolasi)"
              value={formatIdr(data.personal_cash_out)}
              subtitle="Tidak memengaruhi laba usaha"
              icon={<Clock className="h-4 w-4" />}
              tone="warning"
            />
          </div>

          <SurfaceCard className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-elevated)]/40 px-5 py-3.5">
              <span className="text-sm font-bold text-[var(--text)]">Rincian Laba Rugi</span>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                {data.date_from} s.d. {data.date_to}
              </span>
            </div>
            <PnlRow
              label="Omzet Pesanan Selesai"
              hint="Diakui pada tanggal pesanan selesai atau diserahkan ke pelanggan."
              value={formatIdr(data.gross_revenue_completed)}
              emphasis="plus"
            />
            <PnlRow
              label="Retur & Pengembalian Dana"
              hint="Diakui pada tanggal dana dikembalikan ke pelanggan."
              value={`- ${formatIdr(data.refund_contra_revenue)}`}
              emphasis="minus"
            />
            <PnlRow
              label="Omzet Bersih"
              value={formatIdr(data.net_revenue)}
              emphasis="subtotal"
            />
            <PnlRow
              label="Biaya Bahan Baku & Kemasan Aktual"
              hint="Dihitung dari pemakaian lot stok aktual, bukan estimasi HPP."
              value={`- ${formatIdr(data.direct_cogs_actual)}`}
              emphasis="minus"
            />
            <PnlRow
              label="Laba Kotor"
              value={formatIdr(data.gross_profit)}
              emphasis="subtotal"
            />
            <PnlRow
              label="Beban Operasional Bisnis"
              hint="Gas, listrik, sewa, kurir (tidak termasuk kas pribadi, belanja pemasok, dan aset)."
              value={`- ${formatIdr(data.business_operational_expense)}`}
              emphasis="minus"
            />
            <PnlRow
              label="Beban Gaji & Payroll"
              hint="Pembayaran payroll terbayar (dipisah agar tidak terhitung ganda)."
              value={`- ${formatIdr(data.payroll_expense ?? "0")}`}
              emphasis="minus"
            />
            <PnlRow
              label="Beban Bahan Rusak & Gagal Produksi"
              hint="Gabungan batch gagal total dan penghapusan stok kedaluwarsa."
              value={`- ${formatIdr(data.waste_spoilage_expense)}`}
              emphasis="minus"
            />
            <PnlRow
              label="Pendapatan Lain-Lain (DP Hangus)"
              hint="Uang muka Pre-Order yang dibatalkan dengan status hangus."
              value={`+ ${formatIdr(data.dp_forfeit_other_income)}`}
              emphasis="plus"
            />
            <PnlRow
              label="Laba Bersih Usaha"
              value={formatIdr(data.net_business_profit)}
              emphasis="total"
            />
          </SurfaceCard>

          <div className="grid gap-4 md:grid-cols-2">
            <SurfaceCard className="border-[var(--info)]/30 bg-[var(--info-bg)]/45 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-[var(--info-fg)]">
                Saldo Titipan DP Pre-Order
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text)] tabular-nums">
                {formatIdr(data.po_deposit_liability_balance)}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                Belum diakui sebagai omzet sampai pesanan selesai diserahkan.
              </div>
            </SurfaceCard>
            <SurfaceCard className="border-[var(--warning)]/30 bg-[var(--warning-bg)]/45 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-[var(--warning-fg)]">
                Pengeluaran Kas Pribadi Pemilik
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text)] tabular-nums">
                {formatIdr(data.personal_cash_out)}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                Terpisah penuh dan tidak mengurangi laba bersih usaha di atas.
              </div>
            </SurfaceCard>
          </div>
        </>
      ) : null}
    </div>
  );
}
