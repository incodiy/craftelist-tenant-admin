import { describe, expect, it } from "vitest";
import {
  addDaysToIsoDate,
  compareDecimalStrings,
  computeCostDeltaPct,
  divideDecimalStrings,
  filterLocationsForOutlet,
  findDuplicateLotCodes,
  generateSuggestedLotCode,
  getLocalTodayIso,
  multiplyDecimalStrings,
  sanitizeDecimalInput,
} from "../src/features/inventory/purchase-form-utils";

describe("purchase-form-utils", () => {
  it("resolves Asia/Jakarta local date instead of UTC yesterday at 03:46 WIB", () => {
    const wibEarlyMorning = new Date("2026-12-25T20:46:33Z"); // 2026-12-26 03:46 WIB
    expect(getLocalTodayIso("Asia/Jakarta", wibEarlyMorning)).toBe("2026-12-26");
  });

  it("adds days to ISO dates safely for due_date and expiry_date auto-fill", () => {
    expect(addDaysToIsoDate("2026-12-26", 14)).toBe("2027-01-09");
    expect(addDaysToIsoDate("2026-12-26", 0)).toBe("2026-12-26");
  });

  it("performs exact decimal math without floating-point drift", () => {
    expect(multiplyDecimalStrings("3", "0.1")).toBe("0.3");
    expect(multiplyDecimalStrings("2.5", "45000")).toBe("112500");
    expect(divideDecimalStrings("200000", "2500")).toBe("80");
    expect(divideDecimalStrings("10000", "3")).toBe("3333.3333");
    expect(compareDecimalStrings("21400.0000", "21400")).toBe(0);
    expect(compareDecimalStrings("0", "0.0001")).toBe(-1);
  });

  it("computes HPP delta percent and ignores zero reference cost", () => {
    expect(computeCostDeltaPct("120", "100")).toBe(20);
    expect(computeCostDeltaPct("75", "100")).toBe(-25);
    expect(computeCostDeltaPct("100", "0")).toBeNull();
  });

  it("generates clean suggested lot codes and detects case-insensitive duplicates", () => {
    expect(generateSuggestedLotCode("2026-12-26", "BHN-01", 1)).toBe("LOT-20261226-BHN01-01");
    const dups = findDuplicateLotCodes(["LOT-A", "lot-a", "LOT-B"]);
    expect(dups.has("LOT-A")).toBe(true);
    expect(dups.has("LOT-B")).toBe(false);
  });

  it("filters storage locations by active outlet while keeping central kitchen locations", () => {
    const locs = [
      { id: "l1", warehouse_id: "w1", outlet_id: "o1", is_central_kitchen: false, code: "R1", name: "Rak O1" },
      { id: "l2", warehouse_id: "w2", outlet_id: "o2", is_central_kitchen: false, code: "R2", name: "Rak O2" },
      { id: "l3", warehouse_id: "w3", outlet_id: "o1", is_central_kitchen: true, code: "CK", name: "Gudang Pusat" },
    ];
    expect(filterLocationsForOutlet(locs, "o2").map((l) => l.id)).toEqual(["l2", "l3"]);
    expect(filterLocationsForOutlet(locs, "").map((l) => l.id)).toEqual(["l1", "l2", "l3"]);
  });

  it("sanitizes decimal input strings with Indonesian comma separator", () => {
    expect(sanitizeDecimalInput("12,34567")).toBe("12.3456");
    expect(sanitizeDecimalInput("Rp 45.000")).toBe("45.000");
  });
});
