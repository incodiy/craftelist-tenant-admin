"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatIdr, InfoTooltip, SurfaceCard } from "@craftelist/ui/primitives";
import type {
  ReconClearingAgingDto,
  ReconDailyPointDto,
} from "@/lib/gateway-recon-api";
import { clearingAgingMeta, fmtAxisShort } from "@/lib/gateway-recon-utils";

const AGING_COLORS: Record<string, string> = {
  T0: "var(--info)",
  T1: "var(--success)",
  T2: "var(--warning)",
  GT_T2: "var(--danger)",
};

export function GatewayReconCharts({
  dailySeries,
  clearingAging,
  onSelectDate,
  onOpenClearingTab,
}: {
  dailySeries: ReconDailyPointDto[];
  clearingAging: ReconClearingAgingDto[];
  onSelectDate: (isoDate: string) => void;
  onOpenClearingTab: () => void;
}) {
  const dailyData = dailySeries.map((d) => ({
    date: d.date,
    label: d.date.slice(5),
    netReceived: Number(d.net_received),
    totalFee: Number(d.total_fee),
    variance: Math.abs(Number(d.variance_amount)),
    rawVariance: d.variance_amount,
    batchCount: d.batch_count,
  }));

  const agingData = clearingAging.map((a) => ({
    bucket: a.bucket,
    label: clearingAgingMeta(a.bucket).label,
    amount: Math.max(0, Number(a.amount)),
    rawAmount: a.amount,
    count: a.count,
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Arus Pencairan Settlement
              <InfoTooltip
                title="Rincian Payout Gateway"
                content="Membandingkan dana bersih diterima bank, biaya MDR+PPN gateway, dan selisih rekonsiliasi per tanggal pencairan. Klik batang untuk menyaring tabel."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Klik tanggal untuk memfilter batch settlement terkait.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" /> Bersih</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--warning)]" /> Fee</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--danger)]" /> Selisih</span>
          </div>
        </div>

        {dailyData.length === 0 ? (
          <p className="py-16 text-center text-xs text-[var(--text-muted)]">
            Belum ada data pencairan pada rentang tanggal ini.
          </p>
        ) : (
          <div className="h-56 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyData}
                accessibilityLayer={false}
                onClick={(state) => {
                  const idx = Number(state?.activeTooltipIndex);
                  if (!Number.isInteger(idx) || !dailyData[idx]) return;
                  onSelectDate(dailyData[idx].date);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmtAxisShort} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} width={48} />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload as (typeof dailyData)[number];
                    return (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs shadow-xl">
                        <p className="mb-1 font-mono font-bold text-[var(--text)]">{row.date} ({row.batchCount} batch)</p>
                        <p className="font-mono tabular-nums text-[var(--success-fg)]">Bersih: {formatIdr(String(row.netReceived))}</p>
                        <p className="font-mono tabular-nums text-[var(--warning-fg)]">Fee MDR+PPN: {formatIdr(String(row.totalFee))}</p>
                        <p className="font-mono tabular-nums text-[var(--danger-fg)]">Selisih: {formatIdr(row.rawVariance)}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="netReceived" fill="var(--success)" radius={[5, 5, 0, 0]} maxBarSize={26} className="cursor-pointer" />
                <Bar dataKey="totalFee" fill="var(--warning)" radius={[5, 5, 0, 0]} maxBarSize={20} className="cursor-pointer" />
                <Bar dataKey="variance" fill="var(--danger)" radius={[5, 5, 0, 0]} maxBarSize={14} className="cursor-pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-4">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
            Umur Clearing Belum Cair (T+0 s.d. &gt;T+2)
            <InfoTooltip
              title="Monitoring Akun 1110"
              content="Mengelompokkan transaksi gateway online (QRIS Dinamis, VA, E-Wallet) yang belum masuk batch settlement bank. Klik batang untuk membuka tab Clearing Belum Cair."
            />
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Pantau pencairan yang tertahan lebih dari T+2 agar tidak ada dana tersangkut.
          </p>
        </div>

        <div className="h-56 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={agingData}
              accessibilityLayer={false}
              onClick={() => onOpenClearingTab()}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={fmtAxisShort} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} width={48} />
              <Tooltip
                cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as (typeof agingData)[number];
                  return (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs shadow-xl">
                      <p className="font-bold text-[var(--text)]">{row.label}</p>
                      <p className="font-mono tabular-nums text-[var(--primary)]">{formatIdr(row.rawAmount)}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{row.count} transaksi belum cair</p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={42} className="cursor-pointer">
                {agingData.map((row) => (
                  <Cell key={row.bucket} fill={AGING_COLORS[row.bucket] ?? "var(--primary)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SurfaceCard>
    </div>
  );
}
