import { describe, expect, it } from "vitest";
import {
  compareDecimalStringsSafe,
  computeOpnameLineVariance,
  formatCostOrLocked,
  getDueCountdown,
  getExpiryState,
  LOT_SOURCE_META,
  MASKED_COST_LABEL,
  sumDecimalStrings,
} from "../src/features/inventory/inventory-labels";

describe("inventory-labels & Enh-24 helpers", () => {
  it("masks monetary values cleanly when cost_visible is false or null", () => {
    const fmt = (v: string) => `Rp ${v}`;
    expect(formatCostOrLocked("150000", false, fmt)).toBe(MASKED_COST_LABEL);
    expect(formatCostOrLocked(null, true, fmt)).toBe(MASKED_COST_LABEL);
    expect(formatCostOrLocked(undefined, true, fmt)).toBe(MASKED_COST_LABEL);
    expect(formatCostOrLocked("150000", true, fmt)).toBe("Rp 150000");
  });

  it("compares and sums 4-decimal strings accurately without floating-point drift", () => {
    expect(sumDecimalStrings(["0.1", "0.2"])).toBe("0.3000");
    expect(sumDecimalStrings(["1000.25", "-250.2500"])).toBe("750.0000");
    expect(compareDecimalStringsSafe("10.0001", "10.0000")).toBe(1);
    expect(compareDecimalStringsSafe("9.9999", "10")).toBe(-1);
    expect(compareDecimalStringsSafe("5", "5.0000")).toBe(0);
  });

  it("computes opname line variance via exact decimal math", () => {
    expect(
      computeOpnameLineVariance({
        inventory_lot_id: "lot-1",
        system_qty: "100.5000",
        counted_qty: "95.25",
      }),
    ).toBe("-5.2500");
    expect(
      computeOpnameLineVariance({
        inventory_lot_id: "",
        system_qty: "100",
        counted_qty: "90",
      }),
    ).toBeNull();
  });

  it("maps PG enum ADJUSTMENT lot source and computes timezone-aware expiry & due countdowns", () => {
    expect(LOT_SOURCE_META.ADJUSTMENT?.label).toBe("Penyesuaian / Opname");
    expect(getExpiryState("2026-12-30", "2027-01-01").kind).toBe("expired");
    expect(getExpiryState("2027-01-05", "2027-01-01").kind).toBe("soon");
    expect(getExpiryState("2027-01-20", "2027-01-01").kind).toBe("ok");
    expect(getDueCountdown("2026-12-31", "TEMPO", "2027-01-01")?.tone).toBe("danger");
    expect(getDueCountdown("2027-01-01", "LUNAS", "2027-01-01")).toBeNull();
  });
});
