"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MoneyText, SurfaceCard } from "@craftelist/ui/primitives";
import type { PromoUsageChartPoint } from "@/lib/promotions-api";

export function PromoUsageChart({
  points,
  onSelectPromo,
}: {
  points: PromoUsageChartPoint[];
  onSelectPromo: (id: string) => void;
}) {
  if (points.length === 0) return null;

  const data = points.map((p) => ({
    id: p.id,
    code: p.code,
    title: p.title || p.code,
    used: p.quota_used,
    discount: Math.round(Number(p.total_discount_given) || 0),
  }));

  return (
    <SurfaceCard className="space-y-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Dampak Diskon &amp; Pemakaian per Promo
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            Klik batang promo untuk membuka riwayat pesanan pengguna voucher.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--primary)]" /> Total Diskon Diberikan (Rp)
        </span>
      </div>

      <div className="h-44 w-full min-w-0 [&_.recharts-wrapper]:outline-none [&_.recharts-surface]:outline-none [&_svg]:outline-none [&_*:focus]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            accessibilityLayer={false}
            margin={{ top: 6, right: 8, left: 4, bottom: 0 }}
            onClick={(state) => {
              const code = state?.activeLabel;
              const match = data.find((x) => x.code === String(code));
              if (match) onSelectPromo(match.id);
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="code" minTickGap={12} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis
              allowDecimals={false}
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
              tick={{ fill: "var(--text-muted)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0]?.payload as { code: string; title: string; used: number; discount: number };
                return (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[11px] shadow-xl">
                    <p className="font-mono font-bold text-[var(--primary)]">{row.code}</p>
                    <p className="text-[var(--text-muted)]">{row.title}</p>
                    <p className="mt-1 font-mono tabular-nums text-[var(--text)]">
                      Diskon: <MoneyText value={String(row.discount)} />
                    </p>
                    <p className="font-mono tabular-nums text-[var(--text-muted)]">Dipakai: {row.used}× order</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="discount" fill="var(--primary)" activeBar={false} radius={[4, 4, 0, 0]} maxBarSize={48} className="cursor-pointer" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </SurfaceCard>
  );
}
