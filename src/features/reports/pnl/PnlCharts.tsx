"use client";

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
import { formatIdr, InfoTooltip, SurfaceCard } from "@craftelist/ui/primitives";
import type { PnlAnalyticsDto } from "@/lib/f7-api";
import { buildPnlWaterfallData, fmtAxisShort } from "@/lib/pnl-utils";

export function PnlCharts({ analytics }: { analytics: PnlAnalyticsDto }) {
  const wfData = buildPnlWaterfallData(analytics.current);
  const seriesData = analytics.series.map((p) => ({
    label: p.label,
    bucket_date: p.bucket_date,
    netRevenue: Number(p.net_revenue),
    cogs: Number(p.direct_cogs),
    opex: Number(p.operating_expenses),
    netProfit: Number(p.net_profit),
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Waterfall Laba Rugi
              <InfoTooltip
                title="Alur Pembentukan Laba Bersih"
                content="Menelusuri langkah demi langkah dari Omzet Kotor (bebas PPN & ongkir) dikurangi Retur, Direct COGS, Beban Ops, Gaji, Waste P&L, Penyusutan CapEx, dan Fee Gateway, ditambah DP Hangus."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Transisi dari omzet kotor ke laba bersih usaha periode aktif.
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-[10px] font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" /> Tambah/Kotor</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--danger)]" /> Beban</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--primary)]" /> Bersih</span>
          </div>
        </div>
        <div className="h-64 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={wfData} accessibilityLayer={false} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={fmtAxisShort} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} width={52} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Tooltip
                cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                content={({ active, payload }) => {
                  const row = payload?.[0]?.payload as (typeof wfData)[number] | undefined;
                  if (!active || !row) return null;
                  return (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg">
                      <p className="font-bold text-[var(--text)]">{row.label}</p>
                      <p className="mt-0.5 font-mono tabular-nums text-[var(--text-muted)]">
                        {row.rawValue < 0 ? `- ${formatIdr(String(Math.abs(row.rawValue)))}` : formatIdr(String(row.rawValue))}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
              <Bar dataKey="delta" stackId="wf" radius={[4, 4, 4, 4]} activeBar={false}>
                {wfData.map((d) => (
                  <Cell key={d.label} fill={d.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Tren Omzet, Beban &amp; Laba ({analytics.granularity === "MONTHLY" ? "Bulanan" : "Harian"})
              <InfoTooltip
                title="Deret Waktu Laba Rugi"
                content="Menampilkan Omzet Bersih, total beban usaha (OpEx + Gaji + Waste + Penyusutan + Fee Gateway), dan garis Laba Bersih per hari atau bulan (otomatis bulanan jika rentang > 62 hari)."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Pantau hari/bulan paling menguntungkan dan lonjakan biaya.
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-[10px] font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--info)]" /> Omzet</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--danger)]" /> Beban</span>
            <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 bg-[var(--primary)]" /> Laba</span>
          </div>
        </div>
        {seriesData.length === 0 ? (
          <p className="py-24 text-center text-xs text-[var(--text-muted)]">
            Belum ada pergerakan pendapatan atau beban pada rentang ini.
          </p>
        ) : (
          <div className="h-64 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={seriesData} accessibilityLayer={false} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmtAxisShort} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} width={52} />
                <ReferenceLine y={0} stroke="var(--border)" />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                  content={({ active, payload }) => {
                    const row = payload?.[0]?.payload as (typeof seriesData)[number] | undefined;
                    if (!active || !row) return null;
                    return (
                      <div className="space-y-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg">
                        <p className="font-mono font-bold text-[var(--text)]">{row.bucket_date}</p>
                        <p className="font-mono tabular-nums text-[var(--info-fg)]">Omzet: {formatIdr(String(row.netRevenue))}</p>
                        <p className="font-mono tabular-nums text-[var(--text-muted)]">COGS: {formatIdr(String(row.cogs))}</p>
                        <p className="font-mono tabular-nums text-[var(--danger-fg)]">Beban: {formatIdr(String(row.opex))}</p>
                        <p className="font-mono font-semibold tabular-nums text-[var(--primary)]">Laba: {formatIdr(String(row.netProfit))}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="netRevenue" fill="var(--info)" radius={[4, 4, 0, 0]} maxBarSize={28} activeBar={false} />
                <Bar dataKey="opex" fill="var(--danger)" radius={[4, 4, 0, 0]} maxBarSize={28} activeBar={false} />
                <Line type="monotone" dataKey="netProfit" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
