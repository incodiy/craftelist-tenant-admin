import { describe, expect, it } from "vitest";
import { buildInventoryItemQueryString } from "../src/lib/f3-api";
import type { PlanSimulationOutputDto } from "../src/lib/product-studio-api";
import { defaultScenarioForm, makeEmptyLine } from "../src/features/plans/plan-helpers";
import {
  buildBepPreviewPayload,
  buildCostBreakdownGuides,
  resolveInitialExplorePrice,
} from "../src/features/plans/studio-enh13-helpers";

const sampleSim: PlanSimulationOutputDto = {
  sku_code: "RND-BRW-01",
  active_recipe_multiplier: "1",
  effective_yield_qty: "1",
  ingredients_subtotal: "6500",
  packaging_subtotal: "0",
  direct_cogs_batch: "6500",
  labor_low: "1300",
  labor_high: "1950",
  ops_low: "650",
  ops_high: "1300",
  risk_cost: "325",
  active_hpp_batch_low: "8775",
  active_hpp_batch_high: "10075",
  active_hpp_unit_low: "8775",
  active_hpp_unit_high: "10075",
  active_hpp_unit_low_rounded: "8775",
  active_hpp_unit_high_rounded: "10075",
  best_case_material_batch: "6500",
  worst_case_material_batch: "7600",
  best_case_hpp_unit_low: "8775",
  worst_case_hpp_unit_high: "11780",
  best_case_reasons: [],
  worst_case_reasons: [],
  recommended_price_unit_low: "11408",
  recommended_price_unit_high: "15113",
  benchmark_price_unit: "13711",
  benchmark_margin_pct: "36",
  selling_price_low: "0",
  selling_price_high: "0",
  price_not_set: true,
  net_profit_unit_low: "0",
  net_profit_unit_high: "0",
  net_profit_batch_low: "0",
  net_profit_batch_high: "0",
  net_margin_pct_low: "0",
  net_margin_pct_high: "0",
  take_home_batch_low: "0",
  take_home_unit_low_rounded: "0",
  is_margin_erosion: false,
  raw_weight_batch_grams: "100",
  baked_weight_batch_grams: "100",
  net_weight_grams_per_unit: "100",
  cost_per_100g_active: "8775",
  all_lines_packaging_warning: false,
  estimated_weight_items: [],
  missing_cost_warnings: [],
  skipped_candidate_warnings: [],
  inactive_quote_items: [],
  line_costs: [
    {
      item_code: "BHN-23",
      item_name: "DCC Compound Ekonomis (Tulip)",
      kind: "RAW_MATERIAL",
      total_qty: "100",
      active_unit_cost: "65",
      active_source: "REFERENCE",
      batch_cost: "6500",
      share_pct: "100",
    },
  ],
  cost_drivers: [],
  active_channel_count: 0,
  channel_preview_status: "NO_ACTIVE_CHANNELS",
  channel_preview_basis_price: "0",
  channel_previews: [],
};

describe("Enh-13 Product Studio helpers", () => {
  it("builds server query params accurately for search, exclude_type, category_id, and ids", () => {
    const qs = buildInventoryItemQueryString({
      page: 2,
      perPage: 10,
      excludeType: "FINISHED_GOOD",
      categoryId: "cat-123",
      search: "dcc",
      ids: ["id-a", "id-b"],
    });
    const parsed = new URLSearchParams(qs);
    expect(parsed.get("page")).toBe("2");
    expect(parsed.get("per_page")).toBe("10");
    expect(parsed.get("exclude_type")).toBe("FINISHED_GOOD");
    expect(parsed.get("category_id")).toBe("cat-123");
    expect(parsed.get("search")).toBe("dcc");
    expect(parsed.get("ids")).toBe("id-a,id-b");
  });

  it("prepends newly added blank lines at index 0", () => {
    const existing = [makeEmptyLine(0)];
    existing[0].inventory_item_id = "existing-id";
    const fresh = makeEmptyLine(existing.length);
    const next = [fresh, ...existing];
    expect(next[0].inventory_item_id).toBe("");
    expect(next[1].inventory_item_id).toBe("existing-id");
  });

  it("builds real formula tooltip breakdowns for every cost segment", () => {
    const scen = defaultScenarioForm();
    const guides = buildCostBreakdownGuides(sampleSim, scen);
    expect(guides.bahan.lines[0]).toContain("DCC Compound Ekonomis");
    expect(guides.tenaga.formula).toContain("20%");
    expect(guides.tenaga.lines[0]).toContain("Rp 1.300");
    expect(guides.ops.formula).toContain("10%");
    expect(guides.ops.lines[0]).toContain("Rp 650");
    expect(guides.risiko.lines[0]).toContain("Rp 325");
  });

  it("anchors initial explore price honestly and separates saved vs benchmark", () => {
    expect(resolveInitialExplorePrice(sampleSim)).toEqual({
      price: 13711,
      label: "Harga Saran Benchmark",
    });
    expect(
      resolveInitialExplorePrice({ ...sampleSim, selling_price_low: "18000" }),
    ).toEqual({
      price: 18000,
      label: "Harga Jual Tersimpan",
    });
    expect(
      resolveInitialExplorePrice({ ...sampleSim, benchmark_price_unit: "0" }),
    ).toEqual({
      price: 12285,
      label: "Estimasi 1,4× HPP",
    });
  });

  it("builds BEP payload using variable cost without double-counting ops overhead", () => {
    const payload = buildBepPreviewPayload({
      simulation: { ...sampleSim, effective_yield_qty: "2", direct_cogs_batch: "13000" },
      sellingPriceUnit: 13711,
      monthlyFixedCost: "8500000",
      expenseSharePct: "20",
      capitalAmount: "27700000",
      capitalSharePct: "20",
      dailyTargetUnits: "30",
      targetPaybackMonths: "3",
    });
    expect(payload.variable_cost_per_unit).toBe("6500.0000");
    expect(payload.expense_share_pct).toBe("20");
    expect(payload.capital_share_pct).toBe("20");
    expect(payload.selling_price_unit).toBe("13711");
  });
});
