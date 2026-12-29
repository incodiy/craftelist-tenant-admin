"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PlanSimulationOutputDto } from "@/lib/product-studio-api";
import { formatPct, formatRp } from "./plan-helpers";

interface StudioCostChartProps {
  simulation: PlanSimulationOutputDto;
}

const SEGMENTS = [
  { key: "bahan", label: "Bahan Baku", color: "#d97706" },
  { key: "kemasan", label: "Kemasan", color: "#0ea5e9" },
  { key: "tenaga", label: "Tenaga Kerja", color: "#8b5cf6" },
  { key: "ops", label: "Operasional", color: "#10b981" },
  { key: "risiko", label: "Risiko", color: "#f43f5e" },
] as const;

/**
 * Interactive Recharts horizontal stacked bar illustrating the exact server-computed
 * HPP composition (Ingredients + Packaging + Labor + Ops + Risk) per batch.
 */
export function StudioCostChart({ simulation }: StudioCostChartProps) {
  const bahan = Number(simulation.ingredients_subtotal) || 0;
  const kemasan = Number(simulation.packaging_subtotal) || 0;
  const tenaga = Number(simulation.labor_low) || 0;
  const ops = Number(simulation.ops_low) || 0;
  const risiko = Number(simulation.risk_cost) || 0;
  const total = Math.max(bahan + kemasan + tenaga + ops + risiko, 0);

  const row = [{ name: "HPP Batch", bahan, kemasan, tenaga, ops, risiko }];
  const values: Record<string, number> = { bahan, kemasan, tenaga, ops, risiko };

  if (total <= 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-[11px] text-[var(--text-muted)]">
        Belum ada nominal biaya untuk ditampilkan pada grafik. Lengkapi harga referensi atau quote bahan.
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="h-9 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={row} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
            <XAxis type="number" hide domain={[0, total]} />
            <YAxis type="category" dataKey="name" hide />
            <Tooltip
              cursor={{ fill: "transparent" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[11px] shadow-lg">
                    <p className="mb-1 font-bold text-[var(--text)]">Rincian HPP Batch (Low)</p>
                    <div className="space-y-0.5">
                      {SEGMENTS.map((seg) => {
                        const val = values[seg.key] ?? 0;
                        if (val <= 0) return null;
                        return (
                          <div key={seg.key} className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                              <span
                                className="inline-block h-2 w-2 rounded-full"
                                style={{ backgroundColor: seg.color }}
                              />
                              {seg.label}
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                              {formatRp(val)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }}
            />
            {SEGMENTS.map((seg, i) => (
              <Bar
                key={seg.key}
                dataKey={seg.key}
                stackId="hpp"
                fill={seg.color}
                isAnimationActive={false}
                radius={
                  i === 0
                    ? [6, 0, 0, 6]
                    : i === SEGMENTS.length - 1
                      ? [0, 6, 6, 0]
                      : [0, 0, 0, 0]
                }
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px]">
        {SEGMENTS.map((seg) => {
          const val = values[seg.key] ?? 0;
          const pct = total > 0 ? (val / total) * 100 : 0;
          return (
            <div key={seg.key} className="flex items-center justify-between gap-1.5">
              <span className="flex min-w-0 items-center gap-1.5 text-[var(--text-muted)]">
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.label}</span>
              </span>
              <span className="shrink-0 font-mono font-semibold tabular-nums text-[var(--text)]">
                {formatRp(val)}{" "}
                <span className="text-[9.5px] font-normal text-[var(--text-muted)]">
                  ({formatPct(pct)})
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
