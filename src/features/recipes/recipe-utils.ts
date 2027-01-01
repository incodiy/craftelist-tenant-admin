import { multiplyDecimalExact } from "../catalog/catalog-utils";
import type { RecipeIngredientInput, UpsertRecipePayload } from "../../lib/recipes-api";

export interface RecipeIngredientRowState extends RecipeIngredientInput {
  clientKey: string;
  sku_code: string;
  item_name: string;
  item_type: string;
  unit_code: string;
  reference_unit_cost: string | null;
  cost_visible: boolean;
}

export interface RecipeOverheadFields {
  laborLow: string;
  laborHigh: string;
  opsLow: string;
  opsHigh: string;
  riskPct: string;
  profitLow: string;
  profitHigh: string;
  bakeLossPct: string;
}

export const RECIPE_OUTPUT_TYPE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Produk Jadi & Sub-Resep" },
  { value: "FINISHED_GOOD", label: "Produk Jadi" },
  { value: "SUB_RECIPE", label: "Sub-Resep" },
];

export const RECIPE_ING_TYPE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Semua Jenis (Non Produk Jadi)" },
  { value: "RAW_MATERIAL", label: "Bahan Baku" },
  { value: "PACKAGING", label: "Kemasan" },
  { value: "SUB_RECIPE", label: "Sub-Resep" },
];

export function formatDecimalPct(raw: string): string {
  const s = raw.trim();
  if (!s) return "0.0%";
  const neg = s.startsWith("-");
  const clean = neg ? s.slice(1) : s;
  const [intPart = "0", fracPart = ""] = clean.split(".");
  // Shift decimal right 2 places (ratio -> %) then round half-away-from-zero to 1 decimal place.
  const fracPadded = `${fracPart}0000`;
  const scaledStr = `${intPart}${fracPadded.slice(0, 3)}`.replace(/^0+(?=\d)/, "") || "0";
  const nextDigit = Number(fracPadded[3] ?? "0");
  let tenths = BigInt(scaledStr);
  if (nextDigit >= 5) tenths += 1n;
  const whole = tenths / 10n;
  const rem = tenths % 10n;
  const sign = neg && tenths > 0n ? "-" : "";
  return `${sign}${whole.toString()}.${rem.toString()}%`;
}

export function humanizeGroupLabel(raw: string): string {
  return raw
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

export function isZeroDecimalString(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const clean = raw.trim().replace(/^-/, "");
  return !clean || clean.replace(/[0.]/g, "") === "";
}

export function estimateIngredientLineCost(
  qtyRaw: string,
  multRaw: string,
  scalesWithYield: boolean,
  unitCostRaw: string | null | undefined,
): string {
  if (!unitCostRaw || isZeroDecimalString(unitCostRaw) || isZeroDecimalString(qtyRaw)) {
    return "0";
  }
  const scaledQty = scalesWithYield
    ? multiplyDecimalExact(qtyRaw, multRaw || "1")
    : qtyRaw;
  return multiplyDecimalExact(scaledQty, unitCostRaw);
}

export function validateRecipeOverheads(oh: RecipeOverheadFields): string | null {
  const num = (s: string) => Number((s || "0").trim());
  const lLo = num(oh.laborLow);
  const lHi = num(oh.laborHigh);
  const oLo = num(oh.opsLow);
  const oHi = num(oh.opsHigh);
  const risk = num(oh.riskPct);
  const pLo = num(oh.profitLow);
  const pHi = num(oh.profitHigh);
  const loss = num(oh.bakeLossPct);
  if ([lLo, lHi, oLo, oHi, risk, pLo, pHi, loss].some((v) => !Number.isFinite(v))) {
    return "Format persentase overhead atau susut panggang tidak valid.";
  }
  if (lLo < 0 || lHi < lLo || lHi > 1000) return "Tenaga Low/High harus di antara 0–1000% dan High ≥ Low.";
  if (oLo < 0 || oHi < oLo || oHi > 1000) return "Ops Low/High harus di antara 0–1000% dan High ≥ Low.";
  if (risk < 0 || risk > 1000) return "Risiko (%) harus di antara 0–1000%.";
  if (pLo < 0 || pHi < pLo || pHi > 1000) return "Profit Low/High harus di antara 0–1000% dan High ≥ Low.";
  if (loss < 0 || loss >= 100) return "Susut panggang (%) harus ≥ 0 dan kurang dari 100%.";
  return null;
}

export function buildRecipePayload(input: {
  outputItemId: string;
  name: string;
  mult: string;
  yieldQty: string;
  estPrepMinutes: string;
  overheads: RecipeOverheadFields;
  changeNote?: string;
  ingredients: RecipeIngredientRowState[];
}): UpsertRecipePayload {
  return {
    output_inventory_item_id: input.outputItemId,
    name: input.name.trim(),
    base_recipe_multiplier: input.mult.trim() || "1",
    expected_yield_qty: input.yieldQty.trim() || "1",
    estimated_prep_minutes: Math.max(0, Math.min(10080, Math.floor(Number(input.estPrepMinutes) || 0))),
    bake_loss_pct: input.overheads.bakeLossPct.trim() || "0",
    labor_low_pct: input.overheads.laborLow.trim() || "20",
    labor_high_pct: input.overheads.laborHigh.trim() || "30",
    ops_low_pct: input.overheads.opsLow.trim() || "10",
    ops_high_pct: input.overheads.opsHigh.trim() || "20",
    risk_pct: input.overheads.riskPct.trim() || "5",
    profit_low_pct: input.overheads.profitLow.trim() || "30",
    profit_high_pct: input.overheads.profitHigh.trim() || "50",
    change_note: input.changeNote?.trim() || null,
    ingredients: input.ingredients
      .filter((i) => i.inventory_item_id)
      .map((i) => ({
        inventory_item_id: i.inventory_item_id,
        qty_per_base_recipe: i.qty_per_base_recipe.trim() || "0",
        scales_with_yield: Boolean(i.scales_with_yield),
        is_packaging: Boolean(i.is_packaging),
        substitution_group: i.substitution_group_id ? null : (i.substitution_group?.trim() || null),
        substitution_group_id: i.substitution_group_id || null,
      })),
  };
}

const ACTION_LABELS: Record<string, string> = {
  RECIPE_CREATE: "Resep dibuat",
  RECIPE_UPDATE: "Resep diperbarui",
  RECIPE_REVISION_CREATE: "Versi baru disimpan",
  RECIPE_ACTIVATE: "Versi diaktifkan / rollback",
  RECIPE_TOGGLE_ACTIVE: "Status aktif diubah",
  RECIPE_CLONE: "Resep diduplikasi",
  RECIPE_DELETE: "Resep dihapus",
};

export function formatRecipeActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}
