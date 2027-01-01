"use client";

import {
  ActionButton,
  InfoTooltip,
  SlidersHorizontal,
  Undo2,
} from "@craftelist/ui/primitives";
import { formatPct, formatRp } from "./plan-helpers";
import type {
  InitialExplorePriceMeta,
  PriceExplorerSimInput,
} from "./studio-enh13-helpers";
export {
  resolveInitialExplorePrice,
  type InitialExplorePriceMeta,
} from "./studio-enh13-helpers";

interface StudioPriceExplorerProps {
  simulation: PriceExplorerSimInput;
  explorePrice: number;
  initialMeta: InitialExplorePriceMeta;
  disabled?: boolean;
  applyLabel?: string;
  onChangeExplorePrice: (price: number) => void;
  onApplySuggestedPrice: (price: number) => void;
}

/**
 * Interactive selling-price exploration slider with Reset button and transparent
 * formula tooltip explaining benchmark price origin vs conservative HPP High profit.
 */
export function StudioPriceExplorer({
  simulation,
  explorePrice,
  initialMeta,
  disabled = false,
  applyLabel = "Terapkan Harga Ini",
  onChangeExplorePrice,
  onApplySuggestedPrice,
}: StudioPriceExplorerProps) {
  const activeHppLow = Number(simulation.active_hpp_unit_low ?? 0);
  const activeHppHigh = Number(simulation.active_hpp_unit_high ?? 0);
  const benchPrice = Math.round(Number(simulation.benchmark_price_unit ?? 0));
  const currentSellLo = Number(simulation.selling_price_low ?? 0);
  const benchMarginPct = Number(simulation.benchmark_margin_pct ?? 0);

  const sliderMin = Math.max(1000, Math.floor((activeHppLow * 0.7) / 500) * 500);
  const sliderMax = Math.max(
    sliderMin + 10000,
    Math.ceil(Math.max(activeHppHigh * 2.6, currentSellLo * 1.4, benchPrice * 1.4, 20000) / 1000) *
      1000,
  );

  const exploreProfitLo = explorePrice - activeHppHigh;
  const exploreMarginLo = explorePrice > 0 ? (exploreProfitLo / explorePrice) * 100 : 0;
  const isDirty = Math.round(explorePrice) !== Math.round(initialMeta.price);

  return (
    <div className="space-y-2.5 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary)]/6 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-[var(--text)]">
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
          <span className="truncate">Eksplorasi Harga Jual</span>
          <InfoTooltip
            align="left"
            widthClass="w-80"
            title="Asal Harga Awal & Margin Konservatif"
            content={
              <div className="space-y-1.5 text-[11px] leading-relaxed">
                <p>
                  <strong className="text-[var(--text)]">Titik Awal ({initialMeta.label}):</strong>{" "}
                  {formatRp(initialMeta.price)}
                </p>
                {benchPrice > 0 ? (
                  <p className="font-mono text-[10.5px] text-[var(--primary)]">
                    Saran = HPP Low ({formatRp(activeHppLow)}) ÷ (1 − {formatPct(benchMarginPct)}) ={" "}
                    {formatRp(benchPrice)}
                  </p>
                ) : null}
                <p className="text-[var(--text-muted)]">
                  <strong>Mengapa margin slider lebih kecil?</strong> Estimasi laba / unit sengaja
                  dikurangi <strong>HPP High ({formatRp(activeHppHigh)})</strong> agar proyeksi tetap
                  konservatif pada skenario overhead terburuk.
                </p>
              </div>
            }
          />
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          {isDirty ? (
            <button
              type="button"
              onClick={() => onChangeExplorePrice(initialMeta.price)}
              title={`Reset ke ${initialMeta.label} (${formatRp(initialMeta.price)})`}
              className="inline-flex h-6 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] font-semibold text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
            >
              <Undo2 className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          ) : null}
          <span className="font-mono text-xs font-bold tabular-nums text-[var(--primary)]">
            {formatRp(explorePrice)}
          </span>
        </div>
      </div>

      <input
        type="range"
        min={sliderMin}
        max={sliderMax}
        step={500}
        value={Math.max(sliderMin, Math.min(sliderMax, explorePrice))}
        aria-label="Geser simulasi harga jual per unit"
        onChange={(e) => onChangeExplorePrice(Number(e.target.value))}
        className="h-2 w-full cursor-pointer accent-[var(--primary)]"
      />

      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[var(--text-muted)]">Estimasi laba / unit (konservatif)</span>
        <span
          className={`font-mono font-bold tabular-nums ${
            exploreProfitLo < 0 ? "text-[var(--danger-fg)]" : "text-[var(--success-fg)]"
          }`}
        >
          {formatRp(exploreProfitLo)} ({formatPct(exploreMarginLo)})
        </span>
      </div>

      {!disabled ? (
        <div className="flex flex-wrap gap-2">
          <ActionButton
            type="button"
            variant="secondary"
            onClick={() => onApplySuggestedPrice(explorePrice)}
            className="min-h-8 flex-1 justify-center px-2.5 text-[11px]"
          >
            {applyLabel}
          </ActionButton>
          {benchPrice > 0 ? (
            <ActionButton
              type="button"
              onClick={() => onApplySuggestedPrice(benchPrice)}
              className="min-h-8 flex-1 justify-center px-2.5 text-[11px]"
            >
              Pakai Saran {formatRp(benchPrice)}
            </ActionButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
