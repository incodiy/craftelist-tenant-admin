import type {
  PlanLineInputPayload,
  ProductPlanScenarioDto,
  SimulatePlanPayload,
} from "@/lib/product-studio-api";

export interface PlanFormLine {
  key: string;
  inventory_item_id: string;
  qty_per_base_recipe: string;
  scales_with_yield: boolean;
  is_packaging: boolean;
  substitution_group_id: string;
  selected_supplier_price_id: string;
  override_unit_cost: string;
  notes: string;
}

export interface PlanScenarioFormState {
  name: string;
  recipe_multiplier: string;
  expected_yield_qty: string;
  bake_loss_pct: string;
  labor_low_pct: string;
  labor_high_pct: string;
  ops_low_pct: string;
  ops_high_pct: string;
  risk_pct: string;
  profit_low_pct: string;
  profit_high_pct: string;
  benchmark_margin_pct: string;
  selling_price_low: string;
  selling_price_high: string;
  po_quota_weight: string;
  fulfillment_mode: "MADE_TO_STOCK" | "MADE_TO_ORDER_PO" | "HYBRID";
  avg_order_qty: string;
  notes: string;
  lines: PlanFormLine[];
}

export const NUM_INPUT_CLS =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20";

export const TEXT_INPUT_CLS =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20";

export const FULFILLMENT_OPTIONS = [
  { value: "HYBRID", label: "Hybrid (Ready + PO)" },
  { value: "MADE_TO_STOCK", label: "Ready Stock" },
  { value: "MADE_TO_ORDER_PO", label: "Pre-Order (PO)" },
];

export const PLAN_STATUS_META: Record<
  string,
  { label: string; tone: "neutral" | "info" | "success" | "warning" }
> = {
  DRAFT: { label: "Draft R&D", tone: "neutral" },
  READY_FOR_LAUNCH: { label: "Siap Rilis", tone: "info" },
  LAUNCHED: { label: "Sudah Dirilis", tone: "success" },
  ARCHIVED: { label: "Diarsipkan", tone: "warning" },
};

export function formatRp(raw: string | number | null | undefined): string {
  const n = Number(raw ?? 0);
  if (!Number.isFinite(n)) return "Rp 0";
  return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(n))}`;
}

export function formatPct(raw: string | number | null | undefined): string {
  const n = Number(raw ?? 0);
  if (!Number.isFinite(n)) return "0.0%";
  return `${n.toFixed(1)}%`;
}

export function makeEmptyLine(idx: number): PlanFormLine {
  return {
    key: `ln-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    inventory_item_id: "",
    qty_per_base_recipe: "100",
    scales_with_yield: true,
    is_packaging: false,
    substitution_group_id: "",
    selected_supplier_price_id: "",
    override_unit_cost: "",
    notes: "",
  };
}

export function defaultScenarioForm(): PlanScenarioFormState {
  return {
    name: "Standar",
    recipe_multiplier: "1",
    expected_yield_qty: "1",
    bake_loss_pct: "0",
    labor_low_pct: "20",
    labor_high_pct: "30",
    ops_low_pct: "10",
    ops_high_pct: "20",
    risk_pct: "5",
    profit_low_pct: "30",
    profit_high_pct: "50",
    benchmark_margin_pct: "",
    selling_price_low: "0",
    selling_price_high: "0",
    po_quota_weight: "1",
    fulfillment_mode: "HYBRID",
    avg_order_qty: "1",
    notes: "",
    lines: [],
  };
}

export function scenarioToForm(sc: ProductPlanScenarioDto): PlanScenarioFormState {
  return {
    name: sc.name,
    recipe_multiplier: sc.recipe_multiplier,
    expected_yield_qty: sc.expected_yield_qty,
    bake_loss_pct: sc.bake_loss_pct,
    labor_low_pct: sc.labor_low_pct,
    labor_high_pct: sc.labor_high_pct,
    ops_low_pct: sc.ops_low_pct,
    ops_high_pct: sc.ops_high_pct,
    risk_pct: sc.risk_pct,
    profit_low_pct: sc.profit_low_pct,
    profit_high_pct: sc.profit_high_pct,
    benchmark_margin_pct: sc.benchmark_margin_pct ?? "",
    selling_price_low: sc.selling_price_low,
    selling_price_high: sc.selling_price_high,
    po_quota_weight: String(sc.po_quota_weight ?? 1),
    fulfillment_mode: sc.fulfillment_mode,
    avg_order_qty: String(sc.avg_order_qty ?? 1),
    notes: sc.notes ?? "",
    lines: sc.lines.map((l, idx) => ({
      key: l.id ?? `ln-${idx}-${l.inventory_item_id}`,
      inventory_item_id: l.inventory_item_id,
      qty_per_base_recipe: l.qty_per_base_recipe,
      scales_with_yield: l.scales_with_yield,
      is_packaging: l.is_packaging,
      substitution_group_id: l.substitution_group_id ?? "",
      selected_supplier_price_id: l.selected_supplier_price_id ?? "",
      override_unit_cost: l.override_unit_cost ?? "",
      notes: l.notes ?? "",
    })),
  };
}

export function formLinesToPayload(lines: PlanFormLine[]): PlanLineInputPayload[] {
  return lines
    .filter((l) => l.inventory_item_id.trim().length > 0)
    .map((l, idx) => ({
      inventory_item_id: l.inventory_item_id,
      qty_per_base_recipe: l.qty_per_base_recipe.trim() || "0",
      scales_with_yield: l.scales_with_yield,
      is_packaging: l.is_packaging,
      substitution_group_id: l.substitution_group_id.trim() || null,
      selected_supplier_price_id: l.selected_supplier_price_id.trim() || null,
      override_unit_cost: l.override_unit_cost.trim() || null,
      sort_order: idx,
      notes: l.notes.trim() || null,
    }));
}

export function formToSimulatePayload(
  code: string,
  form: PlanScenarioFormState,
): SimulatePlanPayload {
  return {
    sku_code: code.trim() || "PLAN-DRAFT",
    recipe_multiplier: form.recipe_multiplier.trim() || "1",
    expected_yield_qty: form.expected_yield_qty.trim() || "1",
    bake_loss_pct: form.bake_loss_pct.trim() || "0",
    labor_low_pct: form.labor_low_pct.trim() || "20",
    labor_high_pct: form.labor_high_pct.trim() || "30",
    ops_low_pct: form.ops_low_pct.trim() || "10",
    ops_high_pct: form.ops_high_pct.trim() || "20",
    risk_pct: form.risk_pct.trim() || "5",
    profit_low_pct: form.profit_low_pct.trim() || "30",
    profit_high_pct: form.profit_high_pct.trim() || "50",
    benchmark_margin_pct: form.benchmark_margin_pct.trim() || undefined,
    selling_price_low: form.selling_price_low.trim() || "0",
    selling_price_high: form.selling_price_high.trim() || "0",
    avg_order_qty: Math.max(1, Math.floor(Number(form.avg_order_qty) || 1)),
    lookback_days: 180,
    lines: formLinesToPayload(form.lines),
  };
}

export function formToScenarioPatch(form: PlanScenarioFormState): Record<string, unknown> {
  return {
    name: form.name.trim() || "Standar",
    recipe_multiplier: form.recipe_multiplier.trim() || "1",
    expected_yield_qty: form.expected_yield_qty.trim() || "1",
    bake_loss_pct: form.bake_loss_pct.trim() || "0",
    labor_low_pct: form.labor_low_pct.trim() || "20",
    labor_high_pct: form.labor_high_pct.trim() || "30",
    ops_low_pct: form.ops_low_pct.trim() || "10",
    ops_high_pct: form.ops_high_pct.trim() || "20",
    risk_pct: form.risk_pct.trim() || "5",
    profit_low_pct: form.profit_low_pct.trim() || "30",
    profit_high_pct: form.profit_high_pct.trim() || "50",
    benchmark_margin_pct: form.benchmark_margin_pct.trim() || undefined,
    clear_benchmark_margin: form.benchmark_margin_pct.trim() === "",
    selling_price_low: form.selling_price_low.trim() || "0",
    selling_price_high: form.selling_price_high.trim() || "0",
    po_quota_weight: Math.max(1, Math.floor(Number(form.po_quota_weight) || 1)),
    fulfillment_mode: form.fulfillment_mode,
    avg_order_qty: Math.max(1, Math.floor(Number(form.avg_order_qty) || 1)),
    notes: form.notes.trim() || undefined,
    lines: formLinesToPayload(form.lines),
  };
}
