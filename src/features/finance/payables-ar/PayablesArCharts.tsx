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
import { AGING_BUCKETS } from "@/lib/payables-ar-utils";
import type { AgingBucketDto, TopCounterpartyDto } from "@/lib/payables-ar-api";

const CP_COLORS = [
  "var(--primary)",
  "var(--info)",
  "var(--warning)",
  "var(--danger)",
  "var(--success)",
  "var(--text-muted)",
];

function fmtAxisShort(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${Math.round(v / 1_000)}rb`;
  return String(v);
}

export function PayablesArCharts({
  apBuckets,
  arBuckets,
  topCounterparties,
  counterpartyTitle,
  activeBucket,
  onSelectBucket,
  onSelectCounterparty,
}: {
  apBuckets: AgingBucketDto[];
  arBuckets: AgingBucketDto[];
  topCounterparties: TopCounterpartyDto[];
  counterpartyTitle: string;
  activeBucket: string;
  onSelectBucket: (bucket: string, target: "AP" | "AR") => void;
  onSelectCounterparty?: (cp: TopCounterpartyDto) => void;
}) {
  const agingData = AGING_BUCKETS.map((b) => {
    const ap = apBuckets.find((x) => x.bucket === b.key);
    const ar = arBuckets.find((x) => x.bucket === b.key);
    return {
      bucket: b.key,
      label: b.label.replace("Belum Jatuh Tempo", "Belum Tempo").replace("Lewat ", ""),
      fullLabel: b.label,
      apAmount: Number(ap?.amount ?? 0),
      apCount: ap?.count ?? 0,
      arAmount: Number(ar?.amount ?? 0),
      arCount: ar?.count ?? 0,
    };
  });

  const cpData = topCounterparties.slice(0, 6).map((c) => ({
    ...c,
    numAmount: Number(c.amount),
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Aging Utang vs Piutang
              <InfoTooltip
                title="Analisis Umur Jatuh Tempo"
                content="Mengelompokkan sisa utang supplier (AP) dan piutang B2B (AR) berdasarkan keterlambatan dari tanggal jatuh tempo. Klik batang untuk memfilter tab terkait."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Klik kelompok umur untuk langsung menyaring daftar tagihan.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--danger)]" /> Utang AP
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" /> Piutang AR
            </span>
          </div>
        </div>

        <div className="h-56 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={agingData}
              accessibilityLayer={false}
              onClick={(state) => {
                const idx = Number(state?.activeTooltipIndex);
                if (!Number.isInteger(idx) || !agingData[idx]) return;
                const row = agingData[idx];
                const target = row.apAmount >= row.arAmount ? "AP" : "AR";
                onSelectBucket(activeBucket === row.bucket ? "" : row.bucket, target);
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={fmtAxisShort}
                tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as (typeof agingData)[number];
                  return (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs shadow-xl">
                      <p className="mb-1 font-bold text-[var(--text)]">{row.fullLabel}</p>
                      <p className="font-mono tabular-nums text-[var(--danger-fg)]">
                        Utang AP: {formatIdr(String(row.apAmount))} ({row.apCount} nota)
                      </p>
                      <p className="font-mono tabular-nums text-[var(--success-fg)]">
                        Piutang AR: {formatIdr(String(row.arAmount))} ({row.arCount} inv)
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="apAmount" fill="var(--danger)" radius={[5, 5, 0, 0]} maxBarSize={24} className="cursor-pointer" />
              <Bar dataKey="arAmount" fill="var(--success)" radius={[5, 5, 0, 0]} maxBarSize={24} className="cursor-pointer" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-4">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
            {counterpartyTitle}
            <InfoTooltip
              title="Konsentrasi Saldo Terbuka"
              content="Menampilkan supplier atau klien B2B dengan total saldo terbuka terbesar. Klik batang untuk fokus ke pihak terkait."
            />
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Prioritaskan penagihan atau pelunasan berdasarkan nominal terbesar.
          </p>
        </div>

        {cpData.length === 0 ? (
          <p className="py-16 text-center text-xs text-[var(--text-muted)]">
            Tidak ada saldo terbuka pada kategori ini.
          </p>
        ) : (
          <div className="h-56 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cpData} layout="vertical" accessibilityLayer={false} margin={{ left: 6, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={fmtAxisShort}
                  tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={132}
                  tick={{ fill: "var(--text)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload as (typeof cpData)[number];
                    return (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs shadow-xl">
                        <p className="font-bold text-[var(--text)]">{row.name}</p>
                        <p className="font-mono tabular-nums text-[var(--primary)]">{formatIdr(row.amount)}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{row.count} dokumen terbuka</p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="numAmount"
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                  className={onSelectCounterparty ? "cursor-pointer" : undefined}
                  onClick={(d) => {
                    const raw = d as { payload?: TopCounterpartyDto } | undefined;
                    if (raw?.payload && onSelectCounterparty) onSelectCounterparty(raw.payload);
                  }}
                >
                  {cpData.map((row, idx) => (
                    <Cell key={row.id} fill={CP_COLORS[idx % CP_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
