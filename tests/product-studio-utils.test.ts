import { describe, expect, it } from "vitest";
import {
  defaultScenarioForm,
  formatPct,
  formatRp,
  formToScenarioPatch,
  formToSimulatePayload,
  makeEmptyLine,
} from "../src/features/plans/plan-helpers";

describe("product studio plan-helpers", () => {
  it("formats IDR and percentage safely without NaN", () => {
    expect(formatRp("35027")).toMatch(/35\.027/);
    expect(formatRp("invalid")).toBe("Rp 0");
    expect(formatPct("36.5")).toBe("36.5%");
    expect(formatPct(null)).toBe("0.0%");
  });

  it("filters out empty ingredient rows when building simulate and patch payloads", () => {
    const form = defaultScenarioForm();
    form.lines = [
      makeEmptyLine(0),
      {
        ...makeEmptyLine(1),
        inventory_item_id: "item-uuid-1",
        qty_per_base_recipe: "150",
        override_unit_cost: "",
      },
    ];
    const sim = formToSimulatePayload("RND-01", form);
    expect(sim.sku_code).toBe("RND-01");
    expect(sim.lines).toHaveLength(1);
    expect(sim.lines[0].inventory_item_id).toBe("item-uuid-1");
    expect(sim.lines[0].override_unit_cost).toBeNull();

    const patch = formToScenarioPatch(form);
    expect(patch.clear_benchmark_margin).toBe(true);
    expect((patch.lines as unknown[]).length).toBe(1);
  });
});
