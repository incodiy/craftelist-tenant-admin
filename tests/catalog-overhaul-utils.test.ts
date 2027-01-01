import { describe, expect, it } from "vitest";
import {
  isValidProductSlug,
  multiplyDecimalExact,
  suggestInventorySku,
  validateModifierGroupBounds,
} from "../src/features/catalog/catalog-utils";
import { shouldConstrainSidebarHeight } from "../src/hooks/useSyncedSidebarHeight";

describe("Enh-20 catalog overhaul helpers", () => {
  it("generates predictable SKU suggestions per item type", () => {
    expect(suggestInventorySku("RAW_MATERIAL", "DCC Colatta")).toBe("BHN-DCC-01");
    expect(suggestInventorySku("PACKAGING", "Box Brownies 20x10")).toBe("KMS-BOX-01");
    expect(suggestInventorySku("SUB_RECIPE", "Selai Strawberry")).toBe("SUB-SELA-01");
    expect(suggestInventorySku("FINISHED_GOOD", "   ")).toBe("PRD-ITEM-01");
  });

  it("validates product slug format strictly against backend CHECK regex", () => {
    expect(isValidProductSlug("brownies-panggang-20x10")).toBe(true);
    expect(isValidProductSlug("rotisobek")).toBe(true);
    expect(isValidProductSlug("Brownies-Uppercase")).toBe(false);
    expect(isValidProductSlug("-leading-dash")).toBe(false);
    expect(isValidProductSlug("double--dash")).toBe(false);
    expect(isValidProductSlug("has space")).toBe(false);
  });

  it("enforces modifier group min/max constraints matching PG16 CHECK", () => {
    expect(validateModifierGroupBounds("SINGLE", 0, 1)).toBeNull();
    expect(validateModifierGroupBounds("SINGLE", 1, 1)).toBeNull();
    expect(validateModifierGroupBounds("SINGLE", 0, 2)).toContain("Pilih Satu");
    expect(validateModifierGroupBounds("MULTI", 2, 1)).toContain("lebih kecil");
    expect(validateModifierGroupBounds("MULTI", -1, 2)).toContain("≥ 0");
    expect(validateModifierGroupBounds("MULTI", 0, 5)).toBeNull();
  });

  it("multiplies decimals exactly via BigInt without IEEE-754 float drift", () => {
    expect(multiplyDecimalExact("0.1", "0.2")).toBe("0.02");
    expect(multiplyDecimalExact("19.99", "1000")).toBe("19990");
    expect(multiplyDecimalExact("75.25", "227")).toBe("17081.75");
  });

  it("constrains sidebar height only on desktop when sidebar is taller than left column", () => {
    expect(shouldConstrainSidebarHeight(true, 600, 900)).toBe(true);
    expect(shouldConstrainSidebarHeight(true, 900, 600)).toBe(false);
    expect(shouldConstrainSidebarHeight(false, 600, 900)).toBe(false);
    expect(shouldConstrainSidebarHeight(true, 0, 900)).toBe(false);
  });
});
