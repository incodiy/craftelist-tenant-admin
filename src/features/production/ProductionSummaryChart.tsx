"use client";

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ProductionBatchSummaryDto } from "@/lib/f4-production-api";

export function ProductionSummaryChart({ summary }: { summary: ProductionBatchSummaryDto }) {
  const rows = [
    { name: "Terjadwal", count: summary.planned_count, color: "var(--text-muted)" },
    { name: "Jalan", count: summary.in_progress_count, color: "var(--info, #3b82f6)" },
    { name: "Selesai", count: summary.completed_count, color: "var(--success)" },
    { name: "Gagal", count: summary.failed_count, color: "var(--danger)" },
    { name: "Batal", count: summary.cancelled_count, color: "var(--warning)" },
  ].filter((r) => r.count > 0);

  if (rows.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <p className="mb-2 text-xs font-bold text-[var(--text)]">Distribusi Status Batch</p>
      <div className="h-36 w-full [&_svg]:outline-none [&_*]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
            <XAxis
              dataKey="name"
              tick={{ fontSize: 10, fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 10, fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--surface-elevated)", fillOpacity: 0.45, stroke: "none" }}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                fontSize: 11,
                color: "var(--text)",
              }}
              formatter={(v) => [`${String(v ?? 0)} batch`, "Jumlah"]}
            />
            <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false}>
              {rows.map((entry) => (
                <Cell key={entry.name} fill={entry.color} stroke="none" />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
