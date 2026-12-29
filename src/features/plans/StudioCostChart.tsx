"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { InfoTooltip } from "@craftelist/ui/primitives";
import type { PlanSimulationOutputDto } from "@/lib/product-studio-api";
import { formatPct, formatRp, type PlanScenarioFormState } from "./plan-helpers";
import {
  buildCostBreakdownGuides,
  COST_CHART_SEGMENTS as SEGMENTS,
} from "./studio-enh13-helpers";
export { buildCostBreakdownGuides, type CostGuideEntry } from "./studio-enh13-helpers";

interface StudioCostChartProps {
  simulation: PlanSimulationOutputDto;
  scenario?: PlanScenarioFormState;
}

/**
 * Interactive Recharts horizontal stacked bar illustrating the exact server-computed
 * HPP composition per batch, with focus outline suppressed and full 1-column legend.
 */
export function StudioCostChart({ simulation, scenario }: StudioCostChartProps) {
  const bahan = Number(simulation.ingredients_subtotal) || 0;
  const kemasan = Number(simulation.packaging_subtotal) || 0;
  const tenaga = Number(simulation.labor_low) || 0;
  const ops = Number(simulation.ops_low) || 0;
  const risiko = Number(simulation.risk_cost) || 0;
  const total = Math.max(bahan + kemasan + tenaga + ops + risiko, 0);

  const row = [{ name: "HPP Batch", bahan, kemasan, tenaga, ops, risiko }];
  const values: Record<string, number> = { bahan, kemasan, tenaga, ops, risiko };
  const guides = buildCostBreakdownGuides(simulation, scenario);

  if (total <= 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-[11px] text-[var(--text-muted)]">
        Belum ada nominal biaya untuk ditampilkan pada grafik. Lengkapi harga referensi atau quote bahan.
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="relative h-9 w-full [&_.recharts-wrapper]:outline-none [&_.recharts-surface]:outline-none [&_svg]:outline-none [&_*:focus]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={row}
            layout="vertical"
            accessibilityLayer={false}
            margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
          >
            <XAxis type="number" hide domain={[0, total]} />
            <YAxis type="category" dataKey="name" hide />
            <Tooltip
              cursor={false}
              offset={14}
              position={{ y: 42 }}
              wrapperStyle={{ pointerEvents: "none", zIndex: 30 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[11px] shadow-xl">
                    <p className="mb-1 font-bold text-[var(--text)]">Rincian HPP Batch (Low)</p>
                    <div className="space-y-0.5">
                      {SEGMENTS.map((seg) => {
                        const val = values[seg.key] ?? 0;
                        if (val <= 0) return null;
                        return (
                          <div key={seg.key} className="flex items-center justify-between gap-4">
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
                activeBar={false}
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

      <div className="flex flex-col gap-1.5 text-[11px]">
        {SEGMENTS.map((seg) => {
          const val = values[seg.key] ?? 0;
          const pct = total > 0 ? (val / total) * 100 : 0;
          const guide = guides[seg.key];
          return (
            <div key={seg.key} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-[var(--text-muted)]">
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="whitespace-nowrap">{seg.label}</span>
                <InfoTooltip
                  align="left"
                  title={guide.title}
                  widthClass="w-72"
                  content={
                    <div className="space-y-1 text-[11px] leading-relaxed">
                      <p className="font-mono text-[10.5px] text-[var(--primary)]">{guide.formula}</p>
                      <ul className="space-y-0.5 text-[var(--text-muted)]">
                        {guide.lines.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    </div>
                  }
                />
              </span>
              <span className="shrink-0 font-mono font-semibold tabular-nums text-[var(--text)]">
                {formatRp(val)}{" "}
                <span className="text-[10px] font-normal text-[var(--text-muted)]">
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
