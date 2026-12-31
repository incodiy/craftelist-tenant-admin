"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SurfaceCard } from "@craftelist/ui/primitives";
import type { PoQuotaCalendarDay } from "@/lib/f5-api";

export function PoQuotaCapacityChart({
  days,
  onSelectDate,
}: {
  days: PoQuotaCalendarDay[];
  onSelectDate: (day: PoQuotaCalendarDay) => void;
}) {
  if (days.length === 0) return null;

  const data = days.map((d) => ({
    raw: d,
    label: d.date.slice(5),
    confirmed: d.quota_confirmed,
    reserved: d.quota_reserved,
    available: d.is_closed || d.is_unlimited ? 0 : d.quota_available,
    status: d.status,
    holiday: d.holiday_name ?? "",
  }));

  return (
    <SurfaceCard className="space-y-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Proyeksi Utilisasi Slot ({days.length} Hari Ke Depan)
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            Klik batang tanggal untuk membuka inspektur pesanan &amp; ubah kuota.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" /> Terkonfirmasi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--warning)]" /> Sementara
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--info)]" /> Sisa Tersedia
          </span>
        </div>
      </div>

      <div className="h-44 w-full min-w-0 [&_.recharts-wrapper]:outline-none [&_.recharts-surface]:outline-none [&_svg]:outline-none [&_*:focus]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            accessibilityLayer={false}
            margin={{ top: 6, right: 6, left: -20, bottom: 0 }}
            onClick={(state) => {
              const label = state?.activeLabel;
              if (!label) return;
              const match = data.find((x) => x.label === String(label));
              if (match) onSelectDate(match.raw);
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="label"
              minTickGap={16}
              tick={{ fill: "var(--text-muted)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis allowDecimals={false} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
              contentStyle={{
                backgroundColor: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                fontSize: "11px",
                color: "var(--text)",
              }}
              formatter={(value, name) => {
                const labelMap: Record<string, string> = {
                  confirmed: "Terkonfirmasi",
                  reserved: "Sementara",
                  available: "Sisa Tersedia",
                };
                return [String(value ?? 0), labelMap[String(name)] ?? String(name)];
              }}
              labelFormatter={(label, payload) => {
                const item = payload?.[0]?.payload as { raw?: PoQuotaCalendarDay } | undefined;
                if (!item?.raw) return String(label);
                const r = item.raw;
                const extra = r.is_closed
                  ? " · Libur/Tutup"
                  : r.is_unlimited
                    ? " · ∞ Tanpa Batas"
                    : "";
                return `${r.date}${extra}${r.holiday_name ? ` (${r.holiday_name})` : ""}`;
              }}
            />
            <Bar dataKey="confirmed" stackId="a" fill="var(--success)" activeBar={false} radius={[0, 0, 0, 0]} className="cursor-pointer" />
            <Bar dataKey="reserved" stackId="a" fill="var(--warning)" activeBar={false} radius={[0, 0, 0, 0]} className="cursor-pointer" />
            <Bar dataKey="available" stackId="a" fill="var(--info)" activeBar={false} radius={[4, 4, 0, 0]} className="cursor-pointer" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </SurfaceCard>
  );
}
