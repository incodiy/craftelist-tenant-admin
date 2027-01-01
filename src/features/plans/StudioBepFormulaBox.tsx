"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Info } from "@craftelist/ui/primitives";
import type { BepProjectionOutputDto } from "@/lib/product-studio-api";
import type { BepSimInput } from "./studio-enh13-helpers";
import { buildBepFormulaLines } from "./studio-enh14-helpers";

interface StudioBepFormulaBoxProps {
  simulation: BepSimInput;
  sellingPriceUnit: number;
  monthlyFixedCost: string;
  expenseSharePct: string;
  capitalAmount: string;
  capitalSharePct: string;
  daysPerMonth: number;
  paybackAfterFixedBep: boolean;
  bepData: BepProjectionOutputDto | null;
}

/**
 * Collapsible live step-by-step formula breakdown for all 3 BEP layers.
 */
export function StudioBepFormulaBox(props: StudioBepFormulaBoxProps) {
  const [open, setOpen] = useState(false);
  const formulas = buildBepFormulaLines(props);

  return (
    <div className="rounded-lg border border-[var(--border)]/70 bg-[var(--surface)]/70">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-[10.5px] font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"
      >
        <span className="flex items-center gap-1.5">
          <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
          Lihat Rincian Rumus Live
        </span>
        {open ? <ChevronUp className="h-3 w-3" aria-hidden="true" /> : <ChevronDown className="h-3 w-3" aria-hidden="true" />}
      </button>

      {open ? (
        <div className="space-y-1.5 border-t border-[var(--border)]/60 px-2.5 py-2 font-mono text-[10px] leading-relaxed text-[var(--text-muted)]">
          <p><strong className="font-sans text-[var(--text)]">1. BEP Batch:</strong> {formulas.layer1}</p>
          <p><strong className="font-sans text-[var(--text)]">2. BEP Ops/Bln:</strong> {formulas.layer2}</p>
          <p><strong className="font-sans text-[var(--text)]">3. Payback:</strong> {formulas.layer3}</p>
          <p className="border-t border-[var(--border)]/50 pt-1 font-sans text-[9.5px] italic">
            Asumsi sebelum pajak &amp; terpisah dari laporan P&amp;L riil (tidak mengubah jurnal akuntansi).
          </p>
        </div>
      ) : null}
    </div>
  );
}
