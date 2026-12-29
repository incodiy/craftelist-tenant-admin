"use client";

import { CraftInspectTarget } from "@craftelist/ui";
import {
  AlertTriangle,
  ErrorState,
  PriceRangeBar,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { PlanSimulationOutputDto } from "@/lib/product-studio-api";
import { formatPct, formatRp } from "./plan-helpers";

interface PlanCockpitSidebarProps {
  simulation?: PlanSimulationOutputDto | null;
  isLoading: boolean;
  error?: Error | null;
  onRetry: () => void;
  hasLines: boolean;
}

export function PlanCockpitSidebar({
  simulation,
  isLoading,
  error,
  onRetry,
  hasLines,
}: PlanCockpitSidebarProps) {
  if (!hasLines) {
    return (
      <SurfaceCard className="space-y-2 p-5">
        <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">Live Feasibility Cockpit</h2>
        <p className="text-xs text-[var(--text-muted)]">
          Tambahkan minimal 1 bahan pada tab <strong>Komposisi &amp; Harga</strong> untuk melihat simulasi HPP, sensitivitas harga supplier, dan margin real-time dari server.
        </p>
      </SurfaceCard>
    );
  }

  if (error) {
    return <ErrorState message={error.message} onRetry={onRetry} />;
  }

  if (isLoading && !simulation) {
    return <SkeletonBlock className="h-[460px] w-full rounded-2xl" />;
  }

  if (!simulation) return null;

  const topDrivers = simulation.cost_drivers.slice(0, 3);
  const warnings = [
    ...simulation.missing_cost_warnings,
    ...simulation.skipped_candidate_warnings,
  ];

  return (
    <div className="space-y-3">
      {simulation.price_not_set ? (
        <SurfaceCard className="border-[var(--info)]/40 bg-[var(--info-bg)]/50 p-3.5 text-xs text-[var(--info-fg)]">
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span>Harga Jual Belum Diisi (PRICE_NOT_SET)</span>
            <StatusBadge label="Info" tone="info" />
          </div>
          <p className="mt-1 opacity-90">
            Isi harga jual rendah–tinggi di tab Target &amp; Skala untuk menghitung laba/rugi dan simulasi fee kanal.
          </p>
        </SurfaceCard>
      ) : simulation.is_margin_erosion ? (
        <SurfaceCard className="border-[var(--danger)]/45 bg-[var(--danger-bg)]/60 p-3.5 text-xs text-[var(--danger-fg)]">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>MARGIN_EROSION: Harga jual di bawah HPP aktif!</span>
          </div>
        </SurfaceCard>
      ) : null}

      <SurfaceCard className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">Live Feasibility Cockpit</h2>
          <StatusBadge
            label={isLoading ? "Menghitung..." : "Server Exact"}
            tone={isLoading ? "warning" : "success"}
            dot
          />
        </div>

        <CraftInspectTarget id="cockpit-hpp" label="Sensitivitas Bahan">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">
              Sensitivitas Bahan Best–Worst Case
            </p>
            <PriceRangeBar
              bestHpp={Number(simulation.best_case_hpp_unit_low)}
              activeHpp={Number(simulation.active_hpp_unit_low)}
              worstHpp={Number(simulation.worst_case_hpp_unit_high)}
              sellingPriceLow={Number(simulation.selling_price_low)}
              sellingPriceHigh={Number(simulation.selling_price_high)}
            />
          </div>
        </CraftInspectTarget>

        <CraftInspectTarget id="cockpit-profit" label="Profit Aktif">
          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">
              Rentang Profit Aktif (Harga Dipilih vs HPP Aktif)
            </p>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[var(--text-muted)]">Laba / Unit</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  simulation.price_not_set
                    ? "text-[var(--text)]"
                    : Number(simulation.net_profit_unit_low) < 0
                      ? "text-[var(--danger-fg)]"
                      : "text-[var(--success-fg)]"
                }`}
              >
                {formatRp(simulation.net_profit_unit_low)} – {formatRp(simulation.net_profit_unit_high)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[var(--text-muted)]">Margin (%)</span>
              <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                {formatPct(simulation.net_margin_pct_low)} – {formatPct(simulation.net_margin_pct_high)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t border-[var(--border)]/60 pt-1.5">
              <span className="text-[var(--text-muted)]">Take-Home / Batch</span>
              <span className="font-mono font-bold tabular-nums text-[var(--primary)]">
                {formatRp(simulation.take_home_batch_low)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[var(--text-muted)]">
                Harga Saran ({formatPct(simulation.benchmark_margin_pct)})
              </span>
              <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                {formatRp(simulation.benchmark_price_unit)}
              </span>
            </div>
          </div>
        </CraftInspectTarget>

        <CraftInspectTarget id="cockpit-weight" label="Berat & Susut">
          <dl className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-xl border border-[var(--border)]/70 p-2">
              <dt className="text-[var(--text-muted)]">Berat Mentah Batch</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                {Number(simulation.raw_weight_batch_grams).toFixed(0)} g
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)]/70 p-2">
              <dt className="text-[var(--text-muted)]">Berat Matang Batch</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                {Number(simulation.baked_weight_batch_grams).toFixed(0)} g
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)]/70 p-2">
              <dt className="text-[var(--text-muted)]">Neto / Unit</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                {Number(simulation.net_weight_grams_per_unit).toFixed(1)} g
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)]/70 p-2">
              <dt className="text-[var(--text-muted)]">Biaya / 100 g</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                {formatRp(simulation.cost_per_100g_active)}
              </dd>
            </div>
          </dl>
        </CraftInspectTarget>

        {topDrivers.length > 0 ? (
          <div className="space-y-1.5 border-t border-[var(--border)]/70 pt-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Top 3 Penggerak Biaya
            </p>
            <ul className="space-y-1.5 text-xs">
              {topDrivers.map((d) => (
                <li key={d.item_code} className="flex items-center justify-between gap-2">
                  <span className="truncate text-[var(--text)]">
                    {d.item_name}{" "}
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      ({formatPct(d.share_pct)})
                    </span>
                  </span>
                  <span className="shrink-0 font-mono font-semibold tabular-nums text-[var(--text)]">
                    {formatRp(d.batch_cost)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {warnings.length > 0 ? (
          <div className="space-y-1 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/45 p-3 text-[11px] text-[var(--warning-fg)]">
            <p className="font-bold">Catatan Validitas Data</p>
            <ul className="list-disc space-y-0.5 pl-4">
              {warnings.slice(0, 5).map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </SurfaceCard>
    </div>
  );
}
