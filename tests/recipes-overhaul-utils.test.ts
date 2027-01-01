import { describe, expect, it } from "vitest";
import {
  buildRecipePayload,
  estimateIngredientLineCost,
  formatDecimalPct,
  formatRecipeActionLabel,
  humanizeGroupLabel,
  isZeroDecimalString,
  validateRecipeOverheads,
} from "../src/features/recipes/recipe-utils";
import { buildRecipeQueryString } from "../src/lib/recipes-api";

describe("recipes-overhaul utils (Enh-21)", () => {
  it("computes scaled and unscaled ingredient line costs accurately without float drift", () => {
    expect(estimateIngredientLineCost("150", "4", true, "80")).toBe("48000");
    expect(estimateIngredientLineCost("5", "4", false, "2000")).toBe("10000");
    expect(estimateIngredientLineCost("20", "4", true, "272.7273")).toBe("21818.184");
    expect(estimateIngredientLineCost("0", "4", true, "80")).toBe("0");
    expect(estimateIngredientLineCost("10", "4", true, null)).toBe("0");
  });

  it("validates overhead bounds and bake loss strictly", () => {
    const valid = {
      laborLow: "15", laborHigh: "30",
      opsLow: "15", opsHigh: "35",
      riskPct: "5", profitLow: "90", profitHigh: "100",
      bakeLossPct: "8",
    };
    expect(validateRecipeOverheads(valid)).toBeNull();
    expect(validateRecipeOverheads({ ...valid, laborLow: "40", laborHigh: "20" })).toContain("Tenaga");
    expect(validateRecipeOverheads({ ...valid, opsLow: "40", opsHigh: "10" })).toContain("Ops");
    expect(validateRecipeOverheads({ ...valid, profitLow: "80", profitHigh: "50" })).toContain("Profit");
    expect(validateRecipeOverheads({ ...valid, bakeLossPct: "100" })).toContain("Susut panggang");
    expect(validateRecipeOverheads({ ...valid, bakeLossPct: "-1" })).toContain("Susut panggang");
  });

  it("builds clean API payloads clearing legacy substitution_group when UUID is set", () => {
    const payload = buildRecipePayload({
      outputItemId: "out-1",
      name: "  Brownies Reguler  ",
      mult: "4",
      yieldQty: "5",
      estPrepMinutes: "90",
      changeNote: "  Revisi gramasi  ",
      overheads: {
        laborLow: "20", laborHigh: "30", opsLow: "10", opsHigh: "20",
        riskPct: "5", profitLow: "30", profitHigh: "50", bakeLossPct: "0",
      },
      ingredients: [
        {
          clientKey: "k1",
          inventory_item_id: "i1",
          sku_code: "BHN-10",
          item_name: "Van Houten",
          item_type: "RAW_MATERIAL",
          unit_code: "gr",
          reference_unit_cost: "272.7273",
          cost_visible: true,
          qty_per_base_recipe: "20",
          scales_with_yield: true,
          is_packaging: false,
          substitution_group: "COKELAT_BUBUK",
          substitution_group_id: "sg-1",
        },
        {
          clientKey: "k2",
          inventory_item_id: "",
          sku_code: "",
          item_name: "",
          item_type: "RAW_MATERIAL",
          unit_code: "gr",
          reference_unit_cost: "0",
          cost_visible: true,
          qty_per_base_recipe: "0",
          scales_with_yield: true,
          is_packaging: false,
        },
      ],
    });
    expect(payload.name).toBe("Brownies Reguler");
    expect(payload.change_note).toBe("Revisi gramasi");
    expect(payload.ingredients).toHaveLength(1);
    expect(payload.ingredients[0].substitution_group).toBeNull();
    expect(payload.ingredients[0].substitution_group_id).toBe("sg-1");
  });

  it("formats recipe query string, percentages, groups, and audit actions", () => {
    const qs = buildRecipeQueryString({
      page: 2, perPage: 25, search: "Brownies", outputItemType: "FINISHED_GOOD",
      hasSubRecipe: true, hasPackaging: true, hasBakeLoss: true,
      hasMarginErosion: true, includeInactive: true,
    });
    expect(qs).toContain("page=2");
    expect(qs).toContain("per_page=25");
    expect(qs).toContain("search=Brownies");
    expect(qs).toContain("output_item_type=FINISHED_GOOD");
    expect(qs).toContain("has_sub_recipe=true");
    expect(qs).toContain("has_packaging=true");
    expect(qs).toContain("has_bake_loss=true");
    expect(qs).toContain("has_margin_erosion=true");
    expect(qs).toContain("include_inactive=true");
    expect(formatDecimalPct("0.3632")).toBe("36.3%");
    expect(humanizeGroupLabel("COKELAT_BUBUK")).toBe("Cokelat Bubuk");
    expect(isZeroDecimalString("0.0000")).toBe(true);
    expect(isZeroDecimalString("5")).toBe(false);
    expect(formatRecipeActionLabel("RECIPE_ACTIVATE")).toBe("Versi diaktifkan / rollback");
  });
});
