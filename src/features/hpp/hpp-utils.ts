import type {
  ExpandedLineDto,
  HppSimulatePayload,
  HppSimulationDto,
  RecipeDto,
  UpsertRecipePayload,
} from "../../lib/recipes-api";
import type {
  BepSimInput,
  CostChartSimInput,
  OverheadPctSummary,
  PriceExplorerSimInput,
} from "../plans/studio-enh13-helpers";

export interface HppOverrideFormState {
  multOverride: string;
  bakeLossOverride: string;
  sellOverride: string;
  laborLow: string;
  laborHigh: string;
  opsLow: string;
  opsHigh: string;
  riskPct: string;
  profitLow: string;
  profitHigh: string;
  avgOrderQty: string;
}

export interface HppExpandedRow extends Record<string, unknown> {
  item_code: string;
  item_name: string;
  kind: string;
  total_qty: string;
  effective_unit_cost: string;
  batch_cost: string;
  weight_grams: string;
  share_pct: string;
  cost_source: string;
  supplier_label: string | null;
  substituted_from: string | null;
}

export function emptyHppOverrides(): HppOverrideFormState {
  return {
    multOverride: "",
    bakeLossOverride: "",
    sellOverride: "",
    laborLow: "",
    laborHigh: "",
    opsLow: "",
    opsHigh: "",
    riskPct: "",
    profitLow: "",
    profitHigh: "",
    avgOrderQty: "1",
  };
}

export function hasActiveHppOverrides(
  ov: HppOverrideFormState,
  lineSubs: Record<string, string>,
  quoteOverrides: Record<string, string>,
  variantId: string,
): boolean {
  return Boolean(
    ov.multOverride.trim() ||
      ov.bakeLossOverride.trim() ||
      ov.sellOverride.trim() ||
      ov.laborLow.trim() ||
      ov.laborHigh.trim() ||
      ov.opsLow.trim() ||
      ov.opsHigh.trim() ||
      ov.riskPct.trim() ||
      ov.profitLow.trim() ||
      ov.profitHigh.trim() ||
      (ov.avgOrderQty.trim() && ov.avgOrderQty.trim() !== "1") ||
      variantId ||
      Object.values(lineSubs).some(Boolean) ||
      Object.values(quoteOverrides).some(Boolean),
  );
}

/** Validates resolved overhead & bake-loss overrides client-side before sending POST. */
export function validateHppSimOverrides(
  ov: HppOverrideFormState,
  defaults: {
    laborLow: string;
    laborHigh: string;
    opsLow: string;
    opsHigh: string;
    riskPct: string;
    profitLow: string;
    profitHigh: string;
    bakeLossPct: string;
  },
): string | null {
  const pick = (v: string, fb: string) => Number((v.trim() || fb || "0").replace(",", "."));
  const lLo = pick(ov.laborLow, defaults.laborLow);
  const lHi = pick(ov.laborHigh, defaults.laborHigh);
  const oLo = pick(ov.opsLow, defaults.opsLow);
  const oHi = pick(ov.opsHigh, defaults.opsHigh);
  const risk = pick(ov.riskPct, defaults.riskPct);
  const pLo = pick(ov.profitLow, defaults.profitLow);
  const pHi = pick(ov.profitHigh, defaults.profitHigh);
  const loss = pick(ov.bakeLossOverride, defaults.bakeLossPct);
  const mult = ov.multOverride.trim() ? Number(ov.multOverride.trim()) : 1;

  if ([lLo, lHi, oLo, oHi, risk, pLo, pHi, loss, mult].some((x) => !Number.isFinite(x))) {
    return "Format angka parameter simulasi tidak valid.";
  }
  if (mult <= 0) return "Skala Resep (x) harus lebih dari 0.";
  if (lLo < 0 || lHi < lLo || lHi > 1000) return "Tenaga Rendah/Tinggi harus 0–1000% dan Tinggi ≥ Rendah.";
  if (oLo < 0 || oHi < oLo || oHi > 1000) return "Ops Rendah/Tinggi harus 0–1000% dan Tinggi ≥ Rendah.";
  if (risk < 0 || risk > 1000) return "Risiko (%) harus 0–1000%.";
  if (pLo < 0 || pHi < pLo || pHi > 1000) return "Profit Rendah/Tinggi harus 0–1000% dan Tinggi ≥ Rendah.";
  if (loss < 0 || loss >= 100) return "Susut Panggang (%) harus ≥ 0 dan kurang dari 100%.";
  return null;
}

export function buildHppSimPayload(params: {
  overrides: HppOverrideFormState;
  variantId: string;
  lineSubs: Record<string, string>;
  quoteOverrides: Record<string, string>;
}): HppSimulatePayload {
  const { overrides: ov, variantId, lineSubs, quoteOverrides } = params;
  const cleanSubs: Record<string, string> = {};
  for (const [k, v] of Object.entries(lineSubs)) {
    if (v) cleanSubs[k] = v;
  }
  const cleanQuotes: Record<string, string> = {};
  for (const [k, v] of Object.entries(quoteOverrides)) {
    if (v) cleanQuotes[k] = v;
  }
  const avgQty = Math.max(1, Math.min(1000, Math.floor(Number(ov.avgOrderQty) || 1)));
  return {
    recipe_multiplier: ov.multOverride.trim() || null,
    variant_id: variantId || null,
    bake_loss_pct: ov.bakeLossOverride.trim() || null,
    line_substitutions: cleanSubs,
    supplier_price_overrides: cleanQuotes,
    labor_low_pct: ov.laborLow.trim() || null,
    labor_high_pct: ov.laborHigh.trim() || null,
    ops_low_pct: ov.opsLow.trim() || null,
    ops_high_pct: ov.opsHigh.trim() || null,
    risk_pct: ov.riskPct.trim() || null,
    profit_low_pct: ov.profitLow.trim() || null,
    profit_high_pct: ov.profitHigh.trim() || null,
    custom_selling_price: ov.sellOverride.trim() || null,
    avg_order_qty: avgQty,
    lookback_days: 180,
  };
}

export function computeHppDeltaBadge(
  currentRaw: string,
  baselineRaw: string,
): { label: string; tone: "success" | "danger" } | null {
  const diff = Math.round(Number(currentRaw) - Number(baselineRaw));
  if (!Number.isFinite(diff) || Math.abs(diff) < 1) return null;
  const abs = Math.abs(diff).toLocaleString("id-ID");
  return diff > 0
    ? { label: `↑ +Rp ${abs} vs DB`, tone: "danger" }
    : { label: `↓ -Rp ${abs} vs DB`, tone: "success" };
}

export function toCostChartSimInput(sim: HppSimulationDto): CostChartSimInput {
  return {
    ingredients_subtotal: sim.ingredients_subtotal,
    packaging_subtotal: sim.packaging_subtotal,
    direct_cogs_batch: sim.direct_cogs_batch,
    labor_low: sim.labor_low,
    labor_high: sim.labor_high,
    ops_low: sim.ops_low,
    ops_high: sim.ops_high,
    risk_cost: sim.risk_cost,
    line_costs: sim.expanded_lines.map((l) => ({
      item_name: l.item_name,
      kind: l.kind,
      total_qty: l.total_qty,
      active_unit_cost: l.effective_unit_cost,
      batch_cost: l.batch_cost,
    })),
  };
}

export function toOverheadSummary(
  ov: HppOverrideFormState,
  defaults: {
    laborLow: string;
    laborHigh: string;
    opsLow: string;
    opsHigh: string;
    riskPct: string;
  },
): OverheadPctSummary {
  return {
    labor_low_pct: ov.laborLow.trim() || defaults.laborLow || "0",
    labor_high_pct: ov.laborHigh.trim() || defaults.laborHigh || "0",
    ops_low_pct: ov.opsLow.trim() || defaults.opsLow || "0",
    ops_high_pct: ov.opsHigh.trim() || defaults.opsHigh || "0",
    risk_pct: ov.riskPct.trim() || defaults.riskPct || "0",
  };
}

export function toPriceExplorerSimInput(sim: HppSimulationDto): PriceExplorerSimInput {
  return {
    active_hpp_unit_low: sim.hpp_murni_low_unit,
    active_hpp_unit_high: sim.hpp_murni_high_unit,
    benchmark_price_unit: sim.benchmark_price_unit,
    benchmark_margin_pct: sim.benchmark_margin_pct,
    selling_price_low: sim.active_selling_price_low,
  };
}

export function toBepSimInput(sim: HppSimulationDto): BepSimInput {
  return {
    effective_yield_qty: sim.effective_yield_qty,
    direct_cogs_batch: sim.direct_cogs_batch,
    active_hpp_batch_high: sim.hpp_murni_batch_high,
    active_hpp_unit_high: sim.hpp_murni_high_unit,
  };
}

export function formatCostSourceLabel(raw: string): string {
  switch (raw) {
    case "SELECTED_QUOTE":
      return "Quote Supplier";
    case "PREFERRED_SUPPLIER_QUOTE":
      return "Supplier Utama";
    case "SUBSTITUTION":
      return "Substitusi";
    case "SUB_RECIPE_EXPANDED":
      return "Sub-Resep";
    default:
      return "Patokan";
  }
}

export function toTypedExpandedRows(lines: ExpandedLineDto[]): HppExpandedRow[] {
  return lines.map((l) => ({
    item_code: l.item_code,
    item_name: l.item_name,
    kind: l.kind,
    total_qty: l.total_qty,
    effective_unit_cost: l.effective_unit_cost,
    batch_cost: l.batch_cost,
    weight_grams: l.weight_grams,
    share_pct: l.share_pct,
    cost_source: l.cost_source,
    supplier_label: l.supplier_label ?? null,
    substituted_from: l.substituted_from ?? null,
  }));
}

export function formatSignedPct(raw: string | number): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return "0.0%";
  const rounded = Math.round(n * 10) / 10;
  return `${rounded.toFixed(1)}%`;
}

export function buildRevisionPayloadFromSim(
  recipe: RecipeDto,
  ov: HppOverrideFormState,
): UpsertRecipePayload {
  const changed: string[] = [];
  if (ov.multOverride.trim()) changed.push(`skala ${ov.multOverride.trim()}x`);
  if (ov.bakeLossOverride.trim()) changed.push(`susut ${ov.bakeLossOverride.trim()}%`);
  if (ov.laborLow.trim() || ov.laborHigh.trim()) changed.push("tenaga %");
  if (ov.opsLow.trim() || ov.opsHigh.trim()) changed.push("ops %");
  if (ov.riskPct.trim()) changed.push(`risiko ${ov.riskPct.trim()}%`);
  if (ov.profitLow.trim() || ov.profitHigh.trim()) changed.push("target profit %");

  return {
    output_inventory_item_id: recipe.output_inventory_item_id,
    name: recipe.name,
    base_recipe_multiplier: ov.multOverride.trim() || recipe.base_recipe_multiplier,
    expected_yield_qty: recipe.expected_yield_qty,
    estimated_prep_minutes: recipe.estimated_prep_minutes,
    bake_loss_pct: ov.bakeLossOverride.trim() || recipe.bake_loss_pct,
    labor_low_pct: ov.laborLow.trim() || recipe.labor_low_pct,
    labor_high_pct: ov.laborHigh.trim() || recipe.labor_high_pct,
    ops_low_pct: ov.opsLow.trim() || recipe.ops_low_pct,
    ops_high_pct: ov.opsHigh.trim() || recipe.ops_high_pct,
    risk_pct: ov.riskPct.trim() || recipe.risk_pct,
    profit_low_pct: ov.profitLow.trim() || recipe.profit_low_pct,
    profit_high_pct: ov.profitHigh.trim() || recipe.profit_high_pct,
    change_note:
      changed.length > 0
        ? `Disimpan dari Kalkulator HPP (${changed.join(", ")})`
        : "Revisi dari Kalkulator HPP",
    ingredients: recipe.ingredients.map((i) => ({
      inventory_item_id: i.inventory_item_id,
      qty_per_base_recipe: String(i.qty_per_base_recipe),
      scales_with_yield: Boolean(i.scales_with_yield),
      is_packaging: Boolean(i.is_packaging),
      substitution_group: i.substitution_group_id ? null : i.substitution_group ?? null,
      substitution_group_id: i.substitution_group_id ?? null,
    })),
  };
}
