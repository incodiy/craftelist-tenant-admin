"use client";

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { InfoTooltip, MoneyText, SurfaceCard } from "@craftelist/ui/primitives";
import type { HppSimulationDto } from "@/lib/recipes-api";

const BAR_COLORS = [
  "#f59e0b", // Bahan Baku
  "#38bdf8", // Kemasan
  "#a855f7", // Tenaga Kerja
  "#22c55e", // Operasional
  "#ef4444", // Risiko
];

/**
 * Interactive Recharts cost breakdown bar chart with zero focus/hover white outline
 * (`accessibilityLayer={false}` + outline-none + cursor={false}).
 */
export function HppCostChartCard({ sim }: { sim: HppSimulationDto }) {
  const data = [
    { name: "Bahan Baku", value: Number(sim.ingredients_subtotal) || 0, color: BAR_COLORS[0] },
    { name: "Kemasan", value: Number(sim.packaging_subtotal) || 0, color: BAR_COLORS[1] },
    { name: "Tenaga Kerja", value: Number(sim.labor_low) || 0, color: BAR_COLORS[2] },
    { name: "Operasional", value: Number(sim.ops_low) || 0, color: BAR_COLORS[3] },
    { name: "Risiko", value: Number(sim.risk_cost) || 0, color: BAR_COLORS[4] },
  ];
  const total = data.reduce((sum, d) => sum + d.value, 0);

  if (total <= 0) return null;

  return (
    <SurfaceCard className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-bold text-[var(--text)]">Komposisi HPP Batch (Rendah)</h2>
          <InfoTooltip content="Visualisasi porsi biaya bahan baku, kemasan, tenaga kerja, operasional, dan risiko per 1 batch hasil simulasi server." />
        </div>
        <span className="text-xs font-semibold text-[var(--text-muted)]">
          Total: <MoneyText value={sim.hpp_murni_batch_low} />
        </span>
      </div>

      <div className="h-44 w-full [&_.recharts-wrapper]:outline-none [&_.recharts-surface]:outline-none [&_svg]:outline-none [&_*:focus]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} accessibilityLayer={false} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
            <XAxis dataKey="name" tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis hide />
            <Tooltip
              cursor={false}
              wrapperStyle={{ pointerEvents: "none", zIndex: 20 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const item = payload[0].payload as { name: string; value: number; color: string };
                const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : "0.0";
                return (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-xl">
                    <p className="flex items-center gap-1.5 font-bold text-[var(--text)]">
                      <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </p>
                    <p className="mt-0.5 font-mono tabular-nums text-[var(--text-muted)]">
                      Rp {Math.round(item.value).toLocaleString("id-ID")} ({pct}%)
                    </p>
                  </div>
                );
              }}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]} isAnimationActive={false}>
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} stroke="none" />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </SurfaceCard>
  );
}
