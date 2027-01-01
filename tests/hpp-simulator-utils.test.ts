import { describe, expect, it } from "vitest";
import {
  buildHppSimPayload,
  computeHppDeltaBadge,
  emptyHppOverrides,
  formatCostSourceLabel,
  hasActiveHppOverrides,
  validateHppSimOverrides,
} from "../src/features/hpp/hpp-utils";
import { formatDecimalPct } from "../src/features/recipes/recipe-utils";

const BASE_DEFAULTS = {
  laborLow: "20",
  laborHigh: "30",
  opsLow: "10",
  opsHigh: "20",
  riskPct: "5",
  profitLow: "30",
  profitHigh: "50",
  bakeLossPct: "5",
};

describe("hpp-simulator utils (Enh-23)", () => {
  it("builds per-item line_substitutions and supplier_price_overrides cleanly", () => {
    const ov = {
      ...emptyHppOverrides(),
      multOverride: "2",
      bakeLossOverride: "8",
      sellOverride: "60000",
      avgOrderQty: "3",
    };
    const payload = buildHppSimPayload({
      overrides: ov,
      variantId: "var-1",
      lineSubs: { "BHN-03": "oil-id", "BHN-10": "" },
      quoteOverrides: { "item-flr": "q-1", "item-sug": "" },
    });
    expect(payload.recipe_multiplier).toBe("2");
    expect(payload.bake_loss_pct).toBe("8");
    expect(payload.variant_id).toBe("var-1");
    expect(payload.line_substitutions).toEqual({ "BHN-03": "oil-id" });
    expect(payload.supplier_price_overrides).toEqual({ "item-flr": "q-1" });
    expect(payload.avg_order_qty).toBe(3);
    expect(hasActiveHppOverrides(ov, { "BHN-03": "oil-id" }, {}, "")).toBe(true);
  });

  it("validates overhead low<=high and bake_loss < 100 client-side", () => {
    expect(validateHppSimOverrides(emptyHppOverrides(), BASE_DEFAULTS)).toBeNull();
    expect(
      validateHppSimOverrides({ ...emptyHppOverrides(), laborLow: "45" }, BASE_DEFAULTS),
    ).toContain("Tenaga");
    expect(
      validateHppSimOverrides({ ...emptyHppOverrides(), bakeLossOverride: "100" }, BASE_DEFAULTS),
    ).toContain("Susut");
    expect(
      validateHppSimOverrides({ ...emptyHppOverrides(), multOverride: "0" }, BASE_DEFAULTS),
    ).toContain("Skala");
  });

  it("computes baseline delta badges and cost source labels accurately", () => {
    expect(computeHppDeltaBadge("36000", "35000")).toEqual({
      label: "↑ +Rp 1.000 vs DB",
      tone: "danger",
    });
    expect(computeHppDeltaBadge("33500", "35000")).toEqual({
      label: "↓ -Rp 1.500 vs DB",
      tone: "success",
    });
    expect(computeHppDeltaBadge("35000.4", "35000")).toBeNull();
    expect(formatCostSourceLabel("SELECTED_QUOTE")).toBe("Quote Supplier");
    expect(formatCostSourceLabel("SUBSTITUTION")).toBe("Substitusi");
    expect(formatCostSourceLabel("REFERENCE")).toBe("Patokan");
  });

  it("rounds negative and .x5 decimal ratios accurately (no truncation)", () => {
    expect(formatDecimalPct("-0.1676")).toBe("-16.8%");
    expect(formatDecimalPct("0.3632")).toBe("36.3%");
    expect(formatDecimalPct("0.3635")).toBe("36.4%");
    expect(formatDecimalPct("0")).toBe("0.0%");
    expect(formatDecimalPct("-0.0001")).toBe("0.0%");
  });
});
