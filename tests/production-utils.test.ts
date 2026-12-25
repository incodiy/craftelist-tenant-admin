import { describe, expect, it } from "vitest";
import {
  buildShortageBadge,
  computeExpectedYieldPreview,
  filterStorageLocationsForOutlet,
  formatCleanQty,
  formatQtyWithUnit,
  getOrderStatusLabel,
  isValidNonNegativeDecimal,
  isValidPositiveDecimal,
} from "../src/features/production/production-utils";

describe("production-utils", () => {
  it("formats quantities cleanly without trailing decimal noise", () => {
    expect(formatCleanQty("500.0000", 2)).toBe("500");
    expect(formatCleanQty("3.8667", 4)).toBe("3,8667");
    expect(formatQtyWithUnit("1500.0000", "ml")).toBe("1.500 ml");
    expect(formatCleanQty(null)).toBe("0");
  });

  it("validates positive and non-negative decimal inputs strictly", () => {
    expect(isValidPositiveDecimal("1")).toBe(true);
    expect(isValidPositiveDecimal("2.5")).toBe(true);
    expect(isValidPositiveDecimal("0")).toBe(false);
    expect(isValidPositiveDecimal("-1")).toBe(false);
    expect(isValidPositiveDecimal("1.12345")).toBe(false);
    expect(isValidNonNegativeDecimal("0")).toBe(true);
    expect(isValidNonNegativeDecimal("0.0000")).toBe(true);
    expect(isValidNonNegativeDecimal("-0.1")).toBe(false);
  });

  it("computes expected yield preview safely", () => {
    expect(computeExpectedYieldPreview("1", "5", "2")).toBe(10);
    expect(computeExpectedYieldPreview("2", "6", "3")).toBe(9);
    expect(computeExpectedYieldPreview("0", "5", "1")).toBeNull();
    expect(computeExpectedYieldPreview("1", "5", "0")).toBeNull();
  });

  it("builds honest shortage badge distinguishing confirmed short vs potential watch", () => {
    expect(buildShortageBadge("10", "0", "0")).toEqual({
      label: "Kurang Pasti",
      tone: "danger",
    });
    expect(buildShortageBadge("0", "48", "0")).toEqual({
      label: "Cek Potensi",
      tone: "warning",
    });
    expect(buildShortageBadge("0", "20", "100")).toEqual({
      label: "Cukup",
      tone: "success",
    });
  });

  it("filters storage locations to target outlet or central kitchen", () => {
    const locs = [
      { id: "1", outlet_id: "out-a", is_central_kitchen: false },
      { id: "2", outlet_id: "out-b", is_central_kitchen: true },
      { id: "3", outlet_id: "out-b", is_central_kitchen: false },
    ];
    expect(filterStorageLocationsForOutlet(locs, "out-a").map((l) => l.id)).toEqual(["1", "2"]);
  });

  it("maps order status enums to Indonesian labels", () => {
    expect(getOrderStatusLabel("IN_PRODUCTION")).toBe("Dalam Produksi");
    expect(getOrderStatusLabel("AWAITING_VERIFICATION")).toBe("Menunggu Verifikasi");
  });
});
