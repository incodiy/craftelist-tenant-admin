"use client";

import {
  BarChart3,
  CraftSlidingTabs,
  EmptyState,
  InfoTooltip,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { OwnerCockpitData, RevenueSeriesPoint } from "@/lib/cockpit-api";
import {
  buildWaterfallSteps,
  formatDateId,
  formatRpCompact,
  formatRpExact,
  GRANULARITY_LABELS,
  toNum,
} from "./cockpit-utils";

export type HeroChartMode = "trend" | "waterfall";

export interface CockpitHeroChartProps {
  data: OwnerCockpitData;
  mode: HeroChartMode;
  onModeChange: (m: HeroChartMode) => void;
  focusBucketStart: string | null;
  onSelectBucket: (point: RevenueSeriesPoint) => void;
}

interface TrendDatum {
  bucket_start: string;
  bucket_end: string;
  label: string;
  net_revenue: number;
  cash_in: number;
  gross_profit: number;
  orders_count: number;
  raw: RevenueSeriesPoint;
}

function TrendTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: TrendDatum }>;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="min-w-[210px] rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 text-xs shadow-xl backdrop-blur-md">
      <p className="font-bold text-[var(--text)]">
        {row.bucket_start === row.bucket_end
          ? formatDateId(row.bucket_start)
          : `${formatDateId(row.bucket_start)} – ${formatDateId(row.bucket_end)}`}
      </p>
      <dl className="mt-2 space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-[var(--text-muted)]">● Omzet Bersih</dt>
          <dd className="font-semibold text-[var(--primary)]">{formatRpExact(row.net_revenue)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-[var(--text-muted)]">● Kas Masuk Riil</dt>
          <dd className="font-semibold text-[var(--info-fg)]">{formatRpExact(row.cash_in)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-[var(--text-muted)]">● Laba Kotor</dt>
          <dd className={`font-semibold ${row.gross_profit >= 0 ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}`}>
            {formatRpExact(row.gross_profit)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-[var(--border)]/60 pt-1">
          <dt className="font-sans text-[var(--text-muted)]">Order Selesai</dt>
          <dd className="font-semibold text-[var(--text)]">{row.orders_count}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[10px] text-[var(--text-muted)]">Klik batang untuk memfilter tabel bawah</p>
    </div>
  );
}

function WaterfallTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ReturnType<typeof buildWaterfallSteps>[number] }>;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 text-xs shadow-xl backdrop-blur-md">
      <p className="font-bold text-[var(--text)]">{row.label}</p>
      <p className="mt-1 font-mono text-sm font-bold tabular-nums" style={{ color: row.color }}>
        {formatRpExact(row.actualValue)}
      </p>
    </div>
  );
}

export function CockpitHeroChart({
  data,
  mode,
  onModeChange,
  focusBucketStart,
  onSelectBucket,
}: CockpitHeroChartProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const trendData: TrendDatum[] = data.daily_series.map((p) => ({
    bucket_start: p.bucket_start,
    bucket_end: p.bucket_end,
    label: p.label,
    net_revenue: toNum(p.net_revenue),
    cash_in: toNum(p.cash_in),
    gross_profit: toNum(p.gross_profit),
    orders_count: p.orders_count,
    raw: p,
  }));
  const hasTrendActivity = trendData.some(
    (d) => d.net_revenue !== 0 || d.cash_in !== 0 || d.orders_count > 0,
  );
  const waterfallSteps = buildWaterfallSteps(data.period_pnl);
  const granLabel = GRANULARITY_LABELS[data.period.granularity] ?? data.period.granularity;

  return (
    <SurfaceCard className="min-w-0 space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <BarChart3 className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-bold text-[var(--text)]">
              {mode === "trend"
                ? `Tren Omzet, Kas Riil & Laba Kotor (${granLabel})`
                : "Waterfall Laba Rugi Bisnis"}
            </h2>
            <InfoTooltip
              title={mode === "trend" ? "Interaksi Silang Grafik" : "Paritas Mesin P&L"}
              content={
                mode === "trend"
                  ? "Klik batang tanggal mana pun untuk langsung memfilter Tabel Rincian Transaksi di bawah. Rentang panjang otomatis dikelompokkan Mingguan atau Bulanan."
                  : "Aliran pendapatan hingga laba bersih bisnis sinkron 100% dengan endpoint /api/v1/finance/pnl. CapEx dan Tarik Pribadi tidak mengurangi laba."
              }
            />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {formatDateId(data.period.date_from)} s.d. {formatDateId(data.period.date_to)} ({data.period.days_count} hari)
            {focusBucketStart ? ` · Fokus tanggal aktif` : ""}
          </p>
        </div>

        <CraftSlidingTabs
          ariaLabel="Mode Grafik Utama"
          activeId={mode}
          onChange={(v) => onModeChange(v as HeroChartMode)}
          tabs={[
            { id: "trend", label: "Tren" },
            { id: "waterfall", label: "Waterfall P&L" },
          ]}
        />
      </div>

      <div className="h-[290px] w-full min-w-0">
        {!mounted ? (
          <div className="h-full w-full animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
        ) : mode === "trend" ? (
          !hasTrendActivity ? (
            <EmptyState
              title="Belum ada pergerakan omzet di rentang ini"
              description="Perlebar rentang ke 30 Hari, 3 Bulan, atau selesaikan transaksi POS/PO untuk melihat grafik tren."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={trendData}
                margin={{ top: 10, right: 12, left: 0, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                  axisLine={{ stroke: "var(--border)" }}
                  tickLine={false}
                  minTickGap={16}
                />
                <YAxis
                  tickFormatter={(v: number) => formatRpCompact(v).replace("Rp ", "")}
                  tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip content={<TrendTooltip />} />
                <ReferenceLine y={0} stroke="var(--border)" />
                <Bar
                  dataKey="net_revenue"
                  name="Omzet Bersih"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                  cursor="pointer"
                  onClick={(_barData, index) => {
                    const hit = trendData[index];
                    if (hit) onSelectBucket(hit.raw);
                  }}
                >
                  {trendData.map((d) => (
                    <Cell
                      key={d.bucket_start}
                      fill={
                        focusBucketStart && d.bucket_start === focusBucketStart
                          ? "var(--accent)"
                          : "var(--primary)"
                      }
                      fillOpacity={
                        focusBucketStart && d.bucket_start !== focusBucketStart ? 0.35 : 0.9
                      }
                    />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="cash_in"
                  name="Kas Masuk Riil"
                  stroke="#60A5FA"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="gross_profit"
                  name="Laba Kotor"
                  stroke="#4ADE80"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={waterfallSteps}
              margin={{ top: 12, right: 12, left: 0, bottom: 16 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                axisLine={{ stroke: "var(--border)" }}
                tickLine={false}
                interval={0}
                angle={-15}
                textAnchor="end"
              />
              <YAxis
                tickFormatter={(v: number) => formatRpCompact(v).replace("Rp ", "")}
                tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip content={<WaterfallTooltip />} />
              <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
              <Bar dataKey="amount" stackId="wf" radius={[5, 5, 0, 0]} maxBarSize={36}>
                {waterfallSteps.map((st) => (
                  <Cell key={st.key} fill={st.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {mode === "trend" ? (
        <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border)]/60 pt-2 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--primary)]" /> Omzet Bersih
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-[#60A5FA]" /> Kas Masuk Riil
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full border-t-2 border-dashed border-[#4ADE80]" /> Laba Kotor
          </span>
          <span className="ml-auto text-[10px]">Klik batang grafik untuk drill-down tanggal</span>
        </div>
      ) : null}
    </SurfaceCard>
  );
}
