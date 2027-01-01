import { describe, expect, it } from "vitest";
import {
  capexStatusMeta,
  computeAutoSalvage,
  computeMonthlyStraightLinePreview,
  depreciationStatusMeta,
  stripDecimalZeros,
  suggestCodePrefix,
} from "../src/lib/capex-utils";

describe("Enh-28 CapEx & ROI utility helpers", () => {
  it("strips trailing decimal zeros cleanly for numeric edit inputs", () => {
    expect(stripDecimalZeros("10162000.0000")).toBe("10162000");
    expect(stripDecimalZeros("12.5000")).toBe("12.5");
    expect(stripDecimalZeros("0.0000")).toBe("0");
    expect(stripDecimalZeros(null)).toBe("");
  });

  it("computes auto salvage from category percentage and caps to 100%", () => {
    expect(computeAutoSalvage("10162000", "10")).toBe("1016200");
    expect(computeAutoSalvage("5000", "0")).toBe("0");
    expect(computeAutoSalvage("5000", "150")).toBe("5000");
  });

  it("validates straight-line depreciation preview and rejects salvage > cost", () => {
    const bad = computeMonthlyStraightLinePreview("5000", "500000", "36");
    expect(bad.valid).toBe(false);
    expect(bad.error).toContain("residu");

    const ok = computeMonthlyStraightLinePreview("100000", "10000", "36");
    expect(ok.valid).toBe(true);
    expect(ok.depreciableBase).toBe(90000);
    expect(ok.monthlyAmount).toBe(2500);
  });

  it("generates uppercase code prefixes and resolves status metadata", () => {
    expect(suggestCodePrefix("MESIN", "Oven")).toBe("MESI");
    expect(suggestCodePrefix("", "Oven Deck")).toBe("OVE");
    expect(suggestCodePrefix("", "")).toBe("CPX");
    expect(capexStatusMeta("DISPOSED").tone).toBe("danger");
    expect(depreciationStatusMeta("FULLY_DEPRECIATED").tone).toBe("success");
  });
});
