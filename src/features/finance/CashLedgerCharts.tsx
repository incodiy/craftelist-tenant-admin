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
import { formatIndoDateShort } from "@/lib/date-utils";
import { getEntryKindLabel } from "@/lib/cash-ledger-utils";
import type { CashLedgerSummaryDto } from "@/lib/f7-api";

const BAR_COLORS = [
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

export function CashLedgerCharts({
  summary,
  activeKind,
  activeCategoryId,
  onSelectDate,
  onSelectKind,
  onSelectCategory,
}: {
  summary: CashLedgerSummaryDto;
  activeKind: string;
  activeCategoryId: string;
  onSelectDate: (isoDate: string) => void;
  onSelectKind: (entryKind: string) => void;
  onSelectCategory: (categoryId: string) => void;
}) {
  const dailyData = summary.daily_series.map((d) => ({
    date: d.date,
    label: d.date.slice(5),
    cashIn: Number(d.cash_in_biz),
    cashOut: Number(d.cash_out_biz),
  }));

  const kindData = summary.by_kind
    .filter((k) => Number(k.net_amount) !== 0)
    .slice(0, 6)
    .map((k) => ({
      entryKind: k.entry_kind,
      label: getEntryKindLabel(k.entry_kind),
      amount: Math.abs(Number(k.net_amount)),
      allocation: k.allocation,
      txCount: k.tx_count,
    }));

  const catData = summary.by_category.filter((c) => Number(c.net_amount) > 0).slice(0, 6);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SurfaceCard className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Tren Arus Kas Harian (Bisnis)
              <InfoTooltip
                title="Tren Harian"
                content="Menampilkan total kas masuk & keluar dompet BISNIS per tanggal. Klik batang untuk memfilter tabel ke tanggal tersebut."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Klik batang tanggal untuk menyaring transaksi harian.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" /> Masuk
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--primary)]" /> Keluar
            </span>
          </div>
        </div>

        {dailyData.length === 0 ? (
          <p className="py-10 text-center text-xs text-[var(--text-muted)]">
            Belum ada pergerakan kas bisnis pada rentang filter ini.
          </p>
        ) : (
          <div className="h-56 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyData}
                accessibilityLayer={false}
                onClick={(state) => {
                  const idx = Number(state?.activeTooltipIndex);
                  if (Number.isInteger(idx) && dailyData[idx]) {
                    onSelectDate(dailyData[idx].date);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={fmtAxisShort}
                  tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload as { date: string; cashIn: number; cashOut: number };
                    return (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs shadow-xl">
                        <p className="mb-1 font-bold text-[var(--text)]">{formatIndoDateShort(row.date)}</p>
                        <p className="font-mono tabular-nums text-[var(--success-fg)]">
                          Masuk: {formatIdr(String(row.cashIn))}
                        </p>
                        <p className="font-mono tabular-nums text-[var(--danger-fg)]">
                          Keluar: {formatIdr(String(row.cashOut))}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="cashIn" fill="var(--success)" radius={[5, 5, 0, 0]} maxBarSize={26} />
                <Bar dataKey="cashOut" fill="var(--primary)" radius={[5, 5, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Komposisi Berdasarkan Jenis &amp; Kategori
              <InfoTooltip
                title="Cross-Filter Komposisi"
                content="Nominal neto per jenis entri (sudah memperhitungkan entri pembalik). Klik batang atau chip kategori untuk memfilter tabel."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Klik batang untuk memfilter tabel per jenis entri.
            </p>
          </div>
        </div>

        {kindData.length === 0 ? (
          <p className="py-10 text-center text-xs text-[var(--text-muted)]">
            Belum ada rincian komposisi kas pada filter ini.
          </p>
        ) : (
          <div className="h-44 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={kindData}
                layout="vertical"
                accessibilityLayer={false}
                margin={{ left: 8, right: 16 }}
              >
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
                  dataKey="label"
                  width={132}
                  tick={{ fill: "var(--text)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload as {
                      label: string;
                      amount: number;
                      txCount: number;
                      allocation: string;
                    };
                    return (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs shadow-xl">
                        <p className="font-bold text-[var(--text)]">{row.label}</p>
                        <p className="font-mono tabular-nums text-[var(--primary)]">{formatIdr(String(row.amount))}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {row.allocation === "PRIBADI" ? "Kas Pribadi · Di Luar P&L" : "Kas Bisnis"} · {row.txCount} entri
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="amount"
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                  className="cursor-pointer"
                  onClick={(d) => {
                    const raw = d as { payload?: { entryKind?: string } } | undefined;
                    const ek = raw?.payload?.entryKind ?? "";
                    if (ek) onSelectKind(activeKind === ek ? "" : ek);
                  }}
                >
                  {kindData.map((row, idx) => (
                    <Cell
                      key={row.entryKind}
                      fill={BAR_COLORS[idx % BAR_COLORS.length]}
                      fillOpacity={!activeKind || activeKind === row.entryKind ? 1 : 0.35}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {catData.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-2.5">
            {catData.map((c) => {
              const cid = c.expense_category_id ?? "";
              const active = Boolean(cid && activeCategoryId === cid);
              return (
                <button
                  key={`${cid || "none"}-${c.category_name}`}
                  type="button"
                  disabled={!cid}
                  onClick={() => cid && onSelectCategory(active ? "" : cid)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)]/40 text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
                  } disabled:cursor-default`}
                >
                  <span>{c.category_name}</span>
                  <span className="font-mono tabular-nums text-[var(--text)]">
                    {formatIdr(c.net_amount)}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </SurfaceCard>
    </div>
  );
}
