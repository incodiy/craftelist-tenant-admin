import { describe, expect, it } from "vitest";
import {
  BATCH_STATUS_META,
  buildBatchCreatePrefillHref,
  buildPurchasePrefillHref,
  buildShortageBadge,
  computeBomRequiredQty,
  computeExpectedYieldPreview,
  computeYieldPercent,
  filterStorageLocationsForOutlet,
  formatCleanQty,
  getMovementTypeLabel,
  getOrderStatusLabel,
  isPoOverdue,
  isValidNonNegativeDecimal,
  isValidPositiveDecimal,
  stripTrailingDecimalZeros,
} from "../src/features/production/production-utils";

describe("production-utils (Enh-25 parity & P0 math)", () => {
  it("computes BOM required qty identically to server (direct multiplier, no base division)", () => {
    // BCG-REG: 150g DCC per 1x base recipe, multiplier=4 -> 600g (NOT 150g!)
    expect(computeBomRequiredQty("150", true, "4")).toBe(600);
    // Fixed non-scaling ingredient stays 1x
    expect(computeBomRequiredQty("10", false, "4")).toBe(10);
    expect(computeBomRequiredQty("0", true, "4")).toBe(0);
    // Expected yield uses base ratio: 5 box * (4 / 4) = 5 box
    expect(computeExpectedYieldPreview("4", "5", "4")).toBe(5);
    expect(computeExpectedYieldPreview("4", "5", "2")).toBe(2.5);
  });

  it("formats quantities, strips trailing decimal zeros, and validates decimals", () => {
    expect(formatCleanQty("500.0000")).toBe("500");
    expect(formatCleanQty("3.8667", 4)).toBe("3,8667");
    expect(stripTrailingDecimalZeros("4.0000")).toBe("4");
    expect(stripTrailingDecimalZeros("2.5000")).toBe("2.5");
    expect(isValidPositiveDecimal("4")).toBe(true);
    expect(isValidPositiveDecimal("0")).toBe(false);
    expect(isValidNonNegativeDecimal("0")).toBe(true);
    expect(isValidNonNegativeDecimal("-1")).toBe(false);
  });

  it("computes yield percentage, overdue PO state, and prefill URLs", () => {
    expect(computeYieldPercent("5", "5")).toBe(100);
    expect(computeYieldPercent("5", "0")).toBe(0);
    expect(isPoOverdue("2026-12-30", "2027-01-02")).toBe(true);
    expect(isPoOverdue("2027-01-03", "2027-01-02")).toBe(false);
    expect(buildPurchasePrefillHref("abc", "12.5000", "out-1")).toBe(
      "/inventory/purchases/create?item_id=abc&qty=12.5&outlet_id=out-1",
    );
    expect(buildBatchCreatePrefillHref("out-1", "item-1")).toBe(
      "/production/batches/create?outlet_id=out-1&item_id=item-1",
    );
  });

  it("maps status badges, movement labels, and central kitchen storage filter", () => {
    expect(BATCH_STATUS_META.FAILED_WRITTEN_OFF.tone).toBe("danger");
    expect(getOrderStatusLabel("CONFIRMED")).toBe("Terkonfirmasi");
    expect(getMovementTypeLabel("PRODUCTION_CONSUME")).toBe("Pemakaian Bahan");
    expect(buildShortageBadge("2", "0", "0").tone).toBe("danger");
    expect(buildShortageBadge("0", "5", "3").tone).toBe("warning");
    expect(buildShortageBadge("0", "2", "5").tone).toBe("success");
    const locs = [
      { id: "1", outlet_id: "out-a", is_central_kitchen: false },
      { id: "2", outlet_id: "out-b", is_central_kitchen: true },
      { id: "3", outlet_id: "out-c", is_central_kitchen: false },
    ];
    expect(filterStorageLocationsForOutlet(locs, "out-a").map((l) => l.id)).toEqual(["1", "2"]);
  });
});
