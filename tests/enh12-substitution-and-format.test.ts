import { describe, expect, it } from "vitest";
import {
  buildSubstitutionGroupCode,
  computePackUnitCostPreview,
  formatCleanDecimal,
  formatFriendlyUnitLabel,
  formatUnitCostRp,
} from "../src/lib/number-format";
import {
  applySubGroupSelectValue,
  formLinesToPayload,
  makeEmptyLine,
  resolveSubGroupSelectValue,
} from "../src/features/plans/plan-helpers";

describe("number-format helpers (Enh-12)", () => {
  it("strips trailing zeroes and caps display decimals to 2", () => {
    expect(formatCleanDecimal("80.0000")).toBe("80");
    expect(formatCleanDecimal("1.0000")).toBe("1");
    expect(formatCleanDecimal("500.0000")).toBe("500");
    expect(formatCleanDecimal("18.5000")).toBe("18.5");
    expect(formatCleanDecimal("242.2907")).toBe("242.29");
    expect(formatCleanDecimal("")).toBe("");
  });

  it("computes pack unit cost preview accurately without floating errors in display", () => {
    expect(computePackUnitCostPreview("200000", "1000")).toBe(200);
    expect(formatUnitCostRp(computePackUnitCostPreview("18500", "1000"))).toBe("Rp 18,5");
    expect(computePackUnitCostPreview("10000", "0")).toBeNull();
  });

  it("generates uppercase ASCII codes and friendly unit labels", () => {
    expect(buildSubstitutionGroupCode("Dark Chocolate Compound!")).toBe("DARK_CHOCOLATE_COMPOUND");
    expect(formatFriendlyUnitLabel("gr", "Gram")).toBe("Gram (gr)");
    expect(formatFriendlyUnitLabel("pcs", "pcs")).toBe("pcs");
  });
});

describe("3-state substitution selection (BUG-02)", () => {
  it("maps default, disabled opt-out, and explicit override cleanly", () => {
    const base = makeEmptyLine(0);
    base.inventory_item_id = "item-1";
    expect(resolveSubGroupSelectValue(base)).toBe("__DEFAULT__");

    const disabledPatch = applySubGroupSelectValue("__DISABLED__");
    expect(disabledPatch).toEqual({ substitution_group_id: "", disable_substitution: true });
    expect(resolveSubGroupSelectValue(disabledPatch)).toBe("__DISABLED__");

    const overridePatch = applySubGroupSelectValue("sg-123");
    expect(overridePatch).toEqual({ substitution_group_id: "sg-123", disable_substitution: false });
    expect(resolveSubGroupSelectValue(overridePatch)).toBe("sg-123");

    const payload = formLinesToPayload([{ ...base, ...disabledPatch, substitution_group_id: "should-be-cleared" }]);
    expect(payload[0].disable_substitution).toBe(true);
    expect(payload[0].substitution_group_id).toBeNull();
  });
});
