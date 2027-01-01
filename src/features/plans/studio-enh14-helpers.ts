import type {
  BepProjectionOutputDto,
  BepScenarioConfigDto,
} from "../../lib/product-studio-api";
import { formatRp, type PlanScenarioFormState } from "./plan-helpers";
import type { BepSimInput } from "./studio-enh13-helpers";

export interface BepConfigFormState {
  /** `null` means inherit live DB `recurring_expenses_monthly` when available. */
  monthlyFixedCostOverride: string | null;
  expenseSharePct: string;
  capitalMode: "capex" | "manual";
  /** `null` means all active CapEx assets selected on initial load. */
  selectedCapexIds: string[] | null;
  manualCapital: string;
  capitalSharePct: string;
  daysPerMonth: string;
  /** Empty by default so users enter realistic sales targets instead of seeing fake optimistic days. */
  dailyTargetUnits: string;
  targetPaybackMonths: string;
  paybackAfterFixedBep: boolean;
}

export type StudioStepVisualState = "done" | "needs_review" | "pending" | "locked";

export interface StudioStepStatusMap {
  target: StudioStepVisualState;
  lines: StudioStepVisualState;
  overhead: StudioStepVisualState;
  ready: StudioStepVisualState;
}

export function defaultBepConfigState(): BepConfigFormState {
  return {
    monthlyFixedCostOverride: null,
    expenseSharePct: "20",
    capitalMode: "capex",
    selectedCapexIds: null,
    manualCapital: "0",
    capitalSharePct: "20",
    daysPerMonth: "30",
    dailyTargetUnits: "",
    targetPaybackMonths: "6",
    paybackAfterFixedBep: false,
  };
}

export function bepDtoToForm(dto?: BepScenarioConfigDto | null): BepConfigFormState {
  const base = defaultBepConfigState();
  if (!dto) return base;
  return {
    monthlyFixedCostOverride: dto.monthly_fixed_cost_override ?? null,
    expenseSharePct: dto.expense_share_pct ?? base.expenseSharePct,
    capitalMode: dto.capital_mode === "manual" ? "manual" : "capex",
    selectedCapexIds: dto.selected_capex_ids ?? null,
    manualCapital: dto.manual_capital ?? base.manualCapital,
    capitalSharePct: dto.capital_share_pct ?? base.capitalSharePct,
    daysPerMonth: String(dto.days_per_month ?? 30),
    dailyTargetUnits: dto.daily_target_units ?? "",
    targetPaybackMonths: dto.target_payback_months ?? base.targetPaybackMonths,
    paybackAfterFixedBep: Boolean(dto.payback_after_fixed_bep),
  };
}

export function bepFormToDto(form: BepConfigFormState): BepScenarioConfigDto {
  const days = Math.min(31, Math.max(1, Math.floor(Number(form.daysPerMonth) || 30)));
  return {
    monthly_fixed_cost_override: form.monthlyFixedCostOverride?.trim() || null,
    expense_share_pct: form.expenseSharePct.trim() || "20",
    capital_mode: form.capitalMode,
    selected_capex_ids: form.selectedCapexIds,
    manual_capital: form.manualCapital.trim() || "0",
    capital_share_pct: form.capitalSharePct.trim() || "20",
    days_per_month: days,
    daily_target_units: form.dailyTargetUnits.trim() || null,
    target_payback_months: form.targetPaybackMonths.trim() || null,
    payback_after_fixed_bep: form.paybackAfterFixedBep,
  };
}

/**
 * Formats a raw numeric string (`"8500000"` or `"1250.5"`) with Indonesian dot thousands
 * and comma decimal separators for display inside currency/number inputs.
 */
export function formatIdrInputDisplay(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const [intRaw = "", decRaw] = trimmed.split(".");
  const digits = intRaw.replace(/\D/g, "");
  if (!digits && decRaw === undefined) return "";
  const grouped = (digits || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (decRaw !== undefined) {
    return `${grouped},${decRaw.replace(/\D/g, "")}`;
  }
  return grouped;
}

/**
 * Parses an Indonesian-formatted input string back to a clean API decimal string.
 */
export function parseIdrInputValue(formatted: string, allowDecimal = true): string {
  if (!formatted.trim()) return "";
  const noThousands = formatted.replace(/\./g, "");
  if (!allowDecimal) {
    return noThousands.replace(/\D+/g, "");
  }
  const normalized = noThousands.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  const dotIdx = normalized.indexOf(".");
  if (dotIdx === -1) return normalized;
  return normalized.slice(0, dotIdx + 1) + normalized.slice(dotIdx + 1).replace(/\./g, "");
}

/**
 * Computes equal-share percentage (`100 / active_product_count`) rounded to 2 decimals.
 */
export function computeEqualSharePct(activeProductCount: number): string {
  const denom = Math.max(1, Math.floor(activeProductCount || 0));
  const raw = Math.min(100, Math.max(0.01, 100 / denom));
  return raw.toFixed(2).replace(/\.?0+$/, "");
}

/**
 * Deterministic 4-state evaluator for `StudioStepperBar` (prevents false-green Step 4 on `create`).
 */
export function evaluateStudioStepStates(params: {
  hasIdentity: boolean;
  hasLines: boolean;
  hasPrice: boolean;
  isHealthyMargin: boolean;
  isLaunched: boolean;
  canPromote: boolean;
  visitedOverhead: boolean;
}): StudioStepStatusMap {
  const target: StudioStepVisualState = params.hasIdentity ? "done" : "pending";
  const lines: StudioStepVisualState = params.hasLines ? "done" : "pending";
  const overhead: StudioStepVisualState =
    params.hasLines && params.hasPrice && params.visitedOverhead
      ? "done"
      : params.hasLines
        ? "needs_review"
        : "pending";
  const ready: StudioStepVisualState = params.isLaunched
    ? "done"
    : !params.canPromote
      ? "locked"
      : params.hasIdentity && params.hasLines && params.hasPrice && params.isHealthyMargin
        ? "done"
        : "pending";
  return { target, lines, overhead, ready };
}

/**
 * Deterministic dirty-check snapshot covering header, scenario form, and BEP config.
 */
export function buildStudioDirtySnapshot(params: {
  planCode: string;
  planName: string;
  categoryId: string;
  outputUnitId: string;
  estPrepMinutes: string;
  planNotes: string;
  imageAssetId?: string | null;
  scenario: PlanScenarioFormState;
  bepConfig: BepConfigFormState;
}): string {
  return JSON.stringify({
    code: params.planCode.trim(),
    name: params.planName.trim(),
    categoryId: params.categoryId,
    outputUnitId: params.outputUnitId,
    estPrepMinutes: params.estPrepMinutes.trim(),
    notes: params.planNotes.trim(),
    imageAssetId: params.imageAssetId ?? null,
    scenario: params.scenario,
    bepConfig: params.bepConfig,
  });
}

/**
 * Builds step-by-step live Indonesian formula strings for the BEP transparency box.
 */
export function buildBepFormulaLines(params: {
  simulation: BepSimInput;
  sellingPriceUnit: number;
  monthlyFixedCost: string;
  expenseSharePct: string;
  capitalAmount: string;
  capitalSharePct: string;
  daysPerMonth: number;
  paybackAfterFixedBep: boolean;
  bepData: BepProjectionOutputDto | null;
}): { layer1: string; layer2: string; layer3: string } {
  const { simulation, sellingPriceUnit, monthlyFixedCost, expenseSharePct, capitalAmount, capitalSharePct, daysPerMonth, paybackAfterFixedBep, bepData } = params;
  const hppBatch = Number(simulation.active_hpp_batch_high) || 0;
  const hppUnitHi = Number(simulation.active_hpp_unit_high) || 0;
  const contrib = Number(bepData?.contribution_margin_unit ?? 0);
  const allocFixed = Number(bepData?.allocated_monthly_fixed_cost ?? 0);
  const effCap = Number(bepData?.effective_capital ?? 0);
  const netHi = Number(bepData?.net_profit_unit_high ?? 0);

  const l1 =
    bepData?.bep_batch_units != null
      ? `ceil(${formatRp(hppBatch)} ÷ ${formatRp(sellingPriceUnit)}) = ${bepData.bep_batch_units} unit`
      : "Isi harga jual > Rp 0 untuk menghitung titik impas 1 batch.";
  const l2 =
    bepData?.bep_monthly_units != null
      ? `(${formatRp(monthlyFixedCost)} × ${expenseSharePct}% = ${formatRp(allocFixed)}) ÷ ${formatRp(contrib)} = ${bepData.bep_monthly_units} unit/bln (~${bepData.bep_monthly_daily_avg}/hari @ ${daysPerMonth} hari)`
      : `(${formatRp(monthlyFixedCost)} × ${expenseSharePct}%) ÷ margin kontribusi (perlu margin > Rp 0).`;
  const baseUnitStr =
    netHi > 0 && effCap > 0
      ? `ceil(${formatRp(capitalAmount)} × ${capitalSharePct}% = ${formatRp(effCap)} ÷ (${formatRp(sellingPriceUnit)} − ${formatRp(hppUnitHi)} = ${formatRp(netHi)}))`
      : `(${formatRp(capitalAmount)} × ${capitalSharePct}%) ÷ laba bersih konservatif`;
  const l3 =
    bepData?.payback_units != null
      ? paybackAfterFixedBep
        ? `${baseUnitStr} + BEP Ops (${bepData.bep_monthly_units ?? 0}) = ${bepData.payback_units} unit`
        : `${baseUnitStr} = ${bepData.payback_units} unit`
      : "Isi modal/CapEx > Rp 0 dan pastikan harga di atas HPP High.";
  return { layer1: l1, layer2: l2, layer3: l3 };
}
