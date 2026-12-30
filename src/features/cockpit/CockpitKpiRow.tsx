"use client";

import {
  AlertTriangle,
  InfoTooltip,
  MoneyText,
  ReceiptText,
  SurfaceCard,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "@craftelist/ui/primitives";
import type { OwnerCockpitData } from "@/lib/cockpit-api";
import {
  ALL_PERIOD_LABELS,
  buildProfitFormulaText,
  calcDelta,
  CASH_SEGMENT_META,
  formatRpCompact,
  formatRpExact,
  toNum,
} from "./cockpit-utils";

function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  const safe = values.length > 1 ? values : [0, ...values];
  const max = Math.max(...safe, 1);
  const min = Math.min(...safe, 0);
  const span = Math.max(max - min, 1);
  const w = 88;
  const h = 28;
  const points = safe
    .map((v, i) => {
      const x = (i / Math.max(safe.length - 1, 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-[88px] shrink-0 overflow-visible" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

function DeltaPill({
  current,
  previous,
  invertGood = false,
}: {
  current: string | number;
  previous: string | number;
  invertGood?: boolean;
}) {
  const delta = calcDelta(current, previous);
  const isGood =
    delta.direction === "flat" || delta.direction === "new"
      ? null
      : invertGood
        ? delta.direction === "down"
        : delta.direction === "up";
  const cls =
    isGood === true
      ? "bg-[var(--success-bg)] text-[var(--success-fg)]"
      : isGood === false
        ? "bg-[var(--danger-bg)] text-[var(--danger-fg)]"
        : "bg-[var(--surface-elevated)] text-[var(--text-muted)]";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${cls}`}>
      {delta.direction === "up" ? <TrendingUp className="h-3 w-3" /> : null}
      {delta.direction === "down" ? <TrendingDown className="h-3 w-3" /> : null}
      {delta.label}
    </span>
  );
}

export interface CockpitKpiRowProps {
  data: OwnerCockpitData;
  onJumpOrders: (status?: string) => void;
  onJumpCash: (entryKind?: string) => void;
  onJumpAlerts: () => void;
  onShowWaterfall: () => void;
}

export function CockpitKpiRow({
  data,
  onJumpOrders,
  onJumpCash,
  onJumpAlerts,
  onShowWaterfall,
}: CockpitKpiRowProps) {
  const periodLabel = ALL_PERIOD_LABELS[data.period.preset] ?? "Periode";
  const netRevSeries = data.daily_series.map((p) => toNum(p.net_revenue));
  const gpSeries = data.daily_series.map((p) => toNum(p.gross_profit));

  const netRev = toNum(data.period_pnl.net_revenue);
  const netProfit = toNum(data.period_pnl.net_business_profit);
  const gp = toNum(data.period_pnl.gross_profit);
  const marginPct = netRev > 0 ? ((gp / netRev) * 100).toFixed(1).replace(".", ",") : "0,0";

  const poRec = toNum(data.po_receivables);
  const poDep = toNum(data.po_deposit_liability);
  const poTotal = poRec + poDep;
  const dpRatio = poTotal > 0 ? Math.round((poDep / poTotal) * 100) : 0;
  const overduePo = data.po_pipeline.reduce((acc, s) => acc + s.overdue_pickup_count, 0);
  const awaitingVerif =
    data.po_pipeline.find((s) => s.status === "AWAITING_VERIFICATION")?.orders_count ?? 0;

  const cashOutTotal = data.cash_out_breakdown.reduce((acc, s) => acc + toNum(s.amount), 0);
  const bizCashOut = toNum(data.period_business_cash_out);
  const personalOut = data.cash_out_breakdown
    .filter((s) => s.allocation === "PRIBADI")
    .reduce((acc, s) => acc + toNum(s.amount), 0);
  const capexOut = data.cash_out_breakdown
    .filter((s) => s.segment_key === "CAPEX_OUT")
    .reduce((acc, s) => acc + toNum(s.amount), 0);
  const opexOut = data.cash_out_breakdown
    .filter((s) => s.segment_key === "OPERATIONAL_EXPENSE")
    .reduce((acc, s) => acc + toNum(s.amount), 0);
  const payrollOut = data.cash_out_breakdown
    .filter((s) => s.segment_key === "PAYROLL_EXPENSE")
    .reduce((acc, s) => acc + toNum(s.amount), 0);
  const kasbonOut = data.cash_out_breakdown
    .filter((s) => s.segment_key === "EMPLOYEE_CASH_ADVANCE")
    .reduce((acc, s) => acc + toNum(s.amount), 0);

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Omzet Bersih & Kas Masuk */}
      <SurfaceCard className="group flex flex-col justify-between p-4 transition hover:border-[var(--primary)]/50">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Omzet Bersih ({periodLabel})
            </span>
            <InfoTooltip
              title="Omzet Bersih vs Kas Masuk"
              content="Omzet dihitung dari nota COMPLETED/REFUNDED dikurangi refund pada periode aktif. Kas Masuk Riil mencakup seluruh pembayaran terverifikasi (termasuk DP Pre-Order)."
            />
          </div>
          <DeltaPill
            current={data.period_pnl.net_revenue}
            previous={data.previous_pnl.net_revenue}
          />
        </div>
        <div className="mt-2 flex items-end justify-between gap-2">
          <button
            type="button"
            onClick={() => onJumpOrders()}
            className="min-w-0 text-left focus:outline-none"
          >
            <MoneyText
              value={data.period_pnl.net_revenue}
              className="block truncate font-mono text-xl font-bold tabular-nums text-[var(--text)]"
            />
            <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">
              Kas Riil: <MoneyText value={data.period_cash_in} className="font-mono font-semibold tabular-nums text-[var(--text)]" />
            </span>
          </button>
          <MiniSparkline values={netRevSeries} color="var(--primary)" />
        </div>
        <p className="mt-2 border-t border-[var(--border)]/60 pt-2 text-[10px] text-[var(--text-muted)]">
          Hari ini: <span className="font-mono font-semibold tabular-nums text-[var(--text)]">{formatRpExact(data.today_revenue)}</span> · Klik untuk rincian order
        </p>
      </SurfaceCard>

      {/* 2. Laba Kotor & Est. Laba Bersih */}
      <SurfaceCard className="group flex flex-col justify-between p-4 transition hover:border-[var(--primary)]/50">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Laba Kotor &amp; Bersih</span>
            <InfoTooltip
              title="Rumus Live Laba Bersih"
              content={buildProfitFormulaText(data.period_pnl)}
            />
          </div>
          <DeltaPill
            current={data.period_pnl.net_business_profit}
            previous={data.previous_pnl.net_business_profit}
          />
        </div>
        <div className="mt-2 flex items-end justify-between gap-2">
          <button
            type="button"
            onClick={onShowWaterfall}
            className="min-w-0 text-left focus:outline-none"
          >
            <MoneyText
              value={data.period_pnl.gross_profit}
              className="block truncate font-mono text-xl font-bold tabular-nums text-[var(--success-fg)]"
            />
            <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">
              Bersih:{" "}
              <span className={`font-mono font-semibold tabular-nums ${netProfit >= 0 ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}`}>
                {formatRpCompact(netProfit)}
              </span>
            </span>
          </button>
          <MiniSparkline values={gpSeries} color={gp >= 0 ? "var(--success)" : "var(--danger)"} />
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-[var(--border)]/60 pt-2 text-[10px]">
          <span className="text-[var(--text-muted)]">
            Margin Kotor: <span className="font-mono font-bold tabular-nums text-[var(--text)]">{marginPct}%</span>
          </span>
          <span className="text-[var(--text-muted)]">
            Waste: <span className="font-mono font-semibold tabular-nums text-[var(--warning-fg)]">{formatRpCompact(data.period_pnl.waste_spoilage_expense)}</span>
          </span>
        </div>
      </SurfaceCard>

      {/* 3. Pipeline Pre-Order & Titipan DP */}
      <SurfaceCard className="group flex flex-col justify-between p-4 transition hover:border-[var(--primary)]/50">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Piutang &amp; DP Pre-Order</span>
            <InfoTooltip
              title="Kewajiban Titipan DP vs Piutang"
              content="Titipan DP belum diakui sebagai omzet sampai pesanan diserahkan (COMPLETED). Sisa tagihan pelanggan dicatat sebagai Piutang PO aktif."
            />
          </div>
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--info-bg)] text-[var(--info-fg)]">
            <ReceiptText className="h-3.5 w-3.5" />
          </span>
        </div>
        <button
          type="button"
          onClick={() => onJumpOrders(awaitingVerif > 0 ? "AWAITING_VERIFICATION" : undefined)}
          className="mt-2 block w-full text-left focus:outline-none"
        >
          <MoneyText
            value={data.po_receivables}
            className="block truncate font-mono text-xl font-bold tabular-nums text-[var(--text)]"
          />
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
            <div
              className="h-full rounded-full bg-[var(--info)] transition-all duration-300"
              style={{ width: `${dpRatio}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span>DP Masuk {dpRatio}% ({formatRpCompact(data.po_deposit_liability)})</span>
            <span>Sisa {100 - dpRatio}%</span>
          </div>
        </button>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)]/60 pt-2 text-[10px]">
          {overduePo > 0 ? (
            <span className="rounded-full bg-[var(--danger-bg)] px-2 py-0.5 font-semibold text-[var(--danger-fg)]">
              {overduePo} pickup lewat jadwal
            </span>
          ) : null}
          {awaitingVerif > 0 ? (
            <span className="rounded-full bg-[var(--warning-bg)] px-2 py-0.5 font-semibold text-[var(--warning-fg)]">
              {awaitingVerif} perlu verifikasi
            </span>
          ) : null}
          {overduePo === 0 && awaitingVerif === 0 ? (
            <span className="text-[var(--text-muted)]">Semua jadwal PO terkendali</span>
          ) : null}
        </div>
      </SurfaceCard>

      {/* 4. Kas Keluar 4-Segmen */}
      <SurfaceCard className="group flex flex-col justify-between p-4 transition hover:border-[var(--primary)]/50">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Arus Kas Keluar</span>
            <InfoTooltip
              title="Pemisahan OpEx, Supplier, CapEx & Pribadi"
              content="Memisahkan biaya rutin dapur/toko (OpEx), pembayaran bahan ke supplier, belanja aset/mesin (CapEx), dan tarik pribadi owner agar angka tidak menakutkan atau bias."
            />
          </div>
          <div className="flex items-center gap-1">
            <DeltaPill
              current={data.period_business_cash_out}
              previous={data.previous_business_cash_out}
              invertGood
            />
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--surface-elevated)] text-[var(--text)]">
              <Wallet className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onJumpCash()}
          className="mt-2 block w-full text-left focus:outline-none"
        >
          <MoneyText
            value={String(bizCashOut)}
            className="block truncate font-mono text-xl font-bold tabular-nums text-[var(--text)]"
          />
          <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
            {data.cash_out_breakdown.map((seg) => {
              const pct = cashOutTotal > 0 ? (toNum(seg.amount) / cashOutTotal) * 100 : 0;
              if (pct <= 0) return null;
              const meta = CASH_SEGMENT_META[seg.segment_key] ?? CASH_SEGMENT_META.OTHER_OUT;
              return (
                <span
                  key={seg.segment_key}
                  style={{ width: `${Math.max(pct, 3)}%`, backgroundColor: meta.color }}
                  title={`${meta.label}: ${formatRpExact(seg.amount)} (${pct.toFixed(1)}%)`}
                />
              );
            })}
          </div>
        </button>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t border-[var(--border)]/60 pt-2 text-[10px] text-[var(--text-muted)]">
          <button type="button" onClick={() => onJumpCash("OPERATIONAL_EXPENSE")} className="hover:text-[var(--primary)] hover:underline">
            OpEx <strong className="font-mono text-[var(--text)]">{formatRpCompact(opexOut)}</strong>
          </button>
          {payrollOut > 0 ? (
            <button type="button" onClick={() => onJumpCash("PAYROLL_EXPENSE")} className="hover:text-[var(--primary)] hover:underline">
              Gaji <strong className="font-mono text-[var(--text)]">{formatRpCompact(payrollOut)}</strong>
            </button>
          ) : null}
          {kasbonOut > 0 ? (
            <button type="button" onClick={() => onJumpCash("EMPLOYEE_CASH_ADVANCE")} className="hover:text-[var(--primary)] hover:underline">
              Kasbon <strong className="font-mono text-[var(--text)]">{formatRpCompact(kasbonOut)}</strong>
            </button>
          ) : null}
          <button type="button" onClick={() => onJumpCash("CAPEX_OUT")} className="hover:text-[var(--primary)] hover:underline">
            CapEx <strong className="font-mono text-[var(--text)]">{formatRpCompact(capexOut)}</strong>
          </button>
          <button
            type="button"
            onClick={() => onJumpCash("OWNER_DRAW")}
            className="hover:text-[var(--warning-fg)] hover:underline"
          >
            Pribadi <strong className="font-mono text-[var(--warning-fg)]">{formatRpCompact(personalOut)}</strong>
          </button>
        </div>
        {data.alerts_summary.critical > 0 ? (
          <button
            type="button"
            onClick={onJumpAlerts}
            className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--danger-fg)] hover:underline"
          >
            <AlertTriangle className="h-3 w-3" /> {data.alerts_summary.critical} alert kritis perlu tindakan
          </button>
        ) : null}
      </SurfaceCard>
    </div>
  );
}
