"use client";

import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MaterialShortageItemDto } from "@/lib/f4-production-api";

export function ShortageChartCard({ items }: { items: MaterialShortageItemDto[] }) {
  const chartData = items
    .slice()
    .sort((a, b) => Number(b.shortage_qty) - Number(a.shortage_qty) || Number(b.confirmed_demand_qty) - Number(a.confirmed_demand_qty))
    .slice(0, 8)
    .map((it) => ({
      name: it.item_name.length > 14 ? `${it.item_name.slice(0, 13)}…` : it.item_name,
      fullName: it.item_name,
      unit: it.base_unit_code,
      butuh: Number(it.confirmed_demand_qty || 0),
      layak: Number(it.eligible_stock_qty || 0),
    }));

  if (chartData.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[var(--text)]">
          Top 8 Kebutuhan Pasti vs Stok Layak Pakai
        </p>
        <p className="text-[11px] text-[var(--text-muted)]">
          Diurutkan dari kekurangan terbesar
        </p>
      </div>
      <div className="h-48 w-full [&_svg]:outline-none [&_*]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
            <XAxis
              dataKey="name"
              tick={{ fontSize: 10, fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--surface-elevated)", fillOpacity: 0.4, stroke: "none" }}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                fontSize: 11,
                color: "var(--text)",
              }}
              labelFormatter={(_lbl, payload) => {
                const row = payload?.[0]?.payload as { fullName?: string; unit?: string } | undefined;
                return row ? `${row.fullName ?? ""} (${row.unit ?? ""})` : "";
              }}
              formatter={(value, name) => [
                Number(value ?? 0).toLocaleString("id-ID", { maximumFractionDigits: 2 }),
                name === "butuh" ? "Kebutuhan Pasti" : "Stok Layak",
              ]}
            />
            <Legend
              wrapperStyle={{ fontSize: 11 }}
              formatter={(val) => (val === "butuh" ? "Kebutuhan Pasti" : "Stok Layak")}
            />
            <Bar dataKey="butuh" fill="var(--danger)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} stroke="none" />
            <Bar dataKey="layak" fill="var(--success)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} stroke="none" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
