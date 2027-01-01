import { formatUnitCostRp } from "../../lib/number-format";
import type {
  BepPreviewRequest,
  PlanSimulationOutputDto,
} from "../../lib/product-studio-api";
import {
  formatPct,
  formatQty,
  formatRp,
  type PlanScenarioFormState,
} from "./plan-helpers";

export const COST_CHART_SEGMENTS = [
  { key: "bahan", label: "Bahan Baku", color: "#d97706" },
  { key: "kemasan", label: "Kemasan", color: "#0ea5e9" },
  { key: "tenaga", label: "Tenaga Kerja", color: "#8b5cf6" },
  { key: "ops", label: "Operasional", color: "#10b981" },
  { key: "risiko", label: "Risiko", color: "#f43f5e" },
] as const;

export type CostChartSegmentKey = (typeof COST_CHART_SEGMENTS)[number]["key"];

export interface CostGuideEntry {
  title: string;
  formula: string;
  lines: string[];
}

export interface InitialExplorePriceMeta {
  price: number;
  label: string;
}

export interface CostChartSimInput {
  ingredients_subtotal: string;
  packaging_subtotal: string;
  direct_cogs_batch: string;
  labor_low: string;
  labor_high: string;
  ops_low: string;
  ops_high: string;
  risk_cost: string;
  line_costs?: ReadonlyArray<{
    item_name: string;
    kind: string;
    total_qty: string;
    active_unit_cost: string;
    batch_cost: string;
  }>;
}

export interface OverheadPctSummary {
  labor_low_pct: string;
  labor_high_pct: string;
  ops_low_pct: string;
  ops_high_pct: string;
  risk_pct: string;
}

export interface PriceExplorerSimInput {
  active_hpp_unit_low: string;
  active_hpp_unit_high: string;
  benchmark_price_unit: string;
  benchmark_margin_pct: string;
  selling_price_low: string;
}

export interface BepSimInput {
  effective_yield_qty: string;
  direct_cogs_batch: string;
  active_hpp_batch_high: string;
  active_hpp_unit_high: string;
}

/**
 * Builds exact formula & live-number breakdowns for every cost segment tooltip.
 */
export function buildCostBreakdownGuides(
  sim: CostChartSimInput,
  scenario?: OverheadPctSummary | PlanScenarioFormState,
): Record<CostChartSegmentKey, CostGuideEntry> {
  const bahan = Number(sim.ingredients_subtotal) || 0;
  const kemasan = Number(sim.packaging_subtotal) || 0;
  const direct = Number(sim.direct_cogs_batch) || bahan + kemasan;
  const rawLines = (sim.line_costs ?? []).filter((l) => l.kind !== "PACKAGING");
  const pkgLines = (sim.line_costs ?? []).filter((l) => l.kind === "PACKAGING");
  const fmtLine = (l: (typeof rawLines)[number]) =>
    `${l.item_name}: ${formatQty(l.total_qty)} × ${formatUnitCostRp(l.active_unit_cost)} = ${formatRp(l.batch_cost)}`;

  const laborLoPct = scenario?.labor_low_pct || "0";
  const laborHiPct = scenario?.labor_high_pct || "0";
  const opsLoPct = scenario?.ops_low_pct || "0";
  const opsHiPct = scenario?.ops_high_pct || "0";
  const riskPct = scenario?.risk_pct || "0";

  return {
    bahan: {
      title: "Bahan Baku (Pangan)",
      formula: "Σ (Qty × Skala × Harga Aktif) untuk baris non-kemasan",
      lines: [
        ...rawLines.slice(0, 4).map(fmtLine),
        ...(rawLines.length > 4 ? [`+${rawLines.length - 4} bahan lainnya`] : []),
        rawLines.length === 0 ? "Belum ada baris bahan baku pangan." : `Total = ${formatRp(bahan)}`,
      ],
    },
    kemasan: {
      title: "Kemasan (Non-Pangan)",
      formula: "Σ (Qty × Harga Aktif) — tidak ikut susut panggang",
      lines: [
        ...pkgLines.slice(0, 4).map(fmtLine),
        ...(pkgLines.length > 4 ? [`+${pkgLines.length - 4} item kemasan lainnya`] : []),
        pkgLines.length === 0 ? "Belum ada item yang dicentang Kemasan." : `Total = ${formatRp(kemasan)}`,
      ],
    },
    tenaga: {
      title: "Tenaga Kerja (Batas Bawah)",
      formula: `(Bahan + Kemasan) × ${laborLoPct}%`,
      lines: [
        `${formatRp(direct)} × ${laborLoPct}% = ${formatRp(sim.labor_low)}`,
        `Batas atas (${laborHiPct}%): ${formatRp(sim.labor_high)}`,
      ],
    },
    ops: {
      title: "Operasional (Batas Bawah)",
      formula: `(Bahan + Kemasan) × ${opsLoPct}%`,
      lines: [
        `${formatRp(direct)} × ${opsLoPct}% = ${formatRp(sim.ops_low)}`,
        `Batas atas (${opsHiPct}%): ${formatRp(sim.ops_high)}`,
      ],
    },
    risiko: {
      title: "Cadangan Risiko",
      formula: `(Bahan + Kemasan) × ${riskPct}%`,
      lines: [`${formatRp(direct)} × ${riskPct}% = ${formatRp(sim.risk_cost)}`],
    },
  };
}

/**
 * Determines the initial price-explorer anchor price and its honest origin label.
 */
export function resolveInitialExplorePrice(sim: PriceExplorerSimInput): InitialExplorePriceMeta {
  const currentSellLo = Number(sim.selling_price_low ?? 0);
  const benchPrice = Math.round(Number(sim.benchmark_price_unit ?? 0));
  const activeHppLow = Number(sim.active_hpp_unit_low ?? 0);
  if (currentSellLo > 0) {
    return { price: Math.round(currentSellLo), label: "Harga Jual Tersimpan" };
  }
  if (benchPrice > 0) {
    return { price: benchPrice, label: "Harga Saran Benchmark" };
  }
  return { price: Math.round(activeHppLow * 1.4), label: "Estimasi 1,4× HPP" };
}

/**
 * Constructs the server BEP preview payload without double-counting ops overhead
 * (`variable_cost_per_unit = direct_cogs_batch / effective_yield_qty`).
 */
export function buildBepPreviewPayload(params: {
  simulation: BepSimInput;
  sellingPriceUnit: number;
  monthlyFixedCost: string;
  expenseSharePct: string;
  capitalAmount: string;
  capitalSharePct: string;
  dailyTargetUnits: string;
  targetPaybackMonths: string;
  daysPerMonth?: string;
  paybackAfterFixedBep?: boolean;
}): BepPreviewRequest {
  const yieldQty = Math.max(Number(params.simulation.effective_yield_qty) || 1, 0.0001);
  const directCogs = Number(params.simulation.direct_cogs_batch) || 0;
  const variableCostUnit = directCogs / yieldQty;
  const days = Math.min(31, Math.max(1, Math.floor(Number(params.daysPerMonth) || 30)));
  return {
    selling_price_unit: String(Math.max(0, Math.round(params.sellingPriceUnit))),
    hpp_batch_high: params.simulation.active_hpp_batch_high,
    variable_cost_per_unit: variableCostUnit.toFixed(4),
    active_hpp_unit_high: params.simulation.active_hpp_unit_high,
    monthly_fixed_cost: params.monthlyFixedCost.trim() || "0",
    expense_share_pct: params.expenseSharePct.trim() || "20",
    capital_amount: params.capitalAmount.trim() || "0",
    capital_share_pct: params.capitalSharePct.trim() || "20",
    daily_target_units: params.dailyTargetUnits.trim() || null,
    target_payback_months: params.targetPaybackMonths.trim() || null,
    days_per_month: days,
    payback_after_fixed_bep: Boolean(params.paybackAfterFixedBep),
  };
}

export { formatPct };
