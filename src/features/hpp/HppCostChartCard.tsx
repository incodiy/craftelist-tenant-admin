"use client";

import { InfoTooltip, MoneyText, SurfaceCard } from "@craftelist/ui/primitives";
import type { HppSimulationDto } from "@/lib/recipes-api";
import { StudioCostChart } from "../plans/StudioCostChart";
import type { OverheadPctSummary } from "../plans/studio-enh13-helpers";
import { toCostChartSimInput } from "./hpp-utils";

/**
 * DRY wrapper reusing Product Studio's horizontal stacked Recharts chart
 * with full 1-column legend, formula tooltips (`Σ qty × Rp`), and zero white hover border.
 */
export function HppCostChartCard({
  sim,
  overheads,
}: {
  sim: HppSimulationDto;
  overheads: OverheadPctSummary;
}) {
  return (
    <SurfaceCard className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-bold text-[var(--text)]">Komposisi HPP Batch (Rendah)</h2>
          <InfoTooltip content="Arahkan kursor ke ikon (?) di tiap baris legenda untuk menelusuri rumus & angka riil pembentuk biaya." />
        </div>
        <span className="text-xs font-semibold text-[var(--text-muted)]">
          Total: <MoneyText value={sim.hpp_murni_batch_low} />
        </span>
      </div>
      <StudioCostChart simulation={toCostChartSimInput(sim)} scenario={overheads} />
    </SurfaceCard>
  );
}
