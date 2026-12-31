import { describe, expect, it } from "vitest";
import {
  buildPromoFilterChips,
  computePromoDiscountAmount,
  formatPromoBenefitSummary,
  generatePromoCodeFromTitle,
} from "../src/features/promotions/promotions-utils";
import type { PromotionSummary } from "../src/lib/promotions-api";

describe("Enh-19 Promotions Studio Utils", () => {
  it("generates sanitized uppercase promo codes from campaign titles", () => {
    expect(generatePromoCodeFromTitle("Diskon Akhir Pekan", "PERCENT")).toBe("DISKAKHI");
    expect(generatePromoCodeFromTitle("   ", "BUNDLE")).toBe("BND");
    expect(generatePromoCodeFromTitle("!!!", "FIXED_AMOUNT")).toBe("VCR");
  });

  it("caps percent discounts with max_discount_amount and respects bundle_min_qty", () => {
    expect(
      computePromoDiscountAmount({
        subtotal: 200_000,
        promoType: "PERCENT",
        discountValue: 50,
        minOrderAmount: 50_000,
        maxDiscountAmount: 25_000,
        totalQty: 2,
      }),
    ).toBe(25_000);

    expect(
      computePromoDiscountAmount({
        subtotal: 120_000,
        promoType: "BUNDLE",
        discountValue: 15_000,
        minOrderAmount: 50_000,
        bundleMinQty: 3,
        totalQty: 2,
      }),
    ).toBe(0);

    expect(
      computePromoDiscountAmount({
        subtotal: 120_000,
        promoType: "PERCENT",
        discountValue: 150,
        minOrderAmount: 0,
        totalQty: 1,
      }),
    ).toBe(120_000);
  });

  it("builds human-friendly status chips and benefit summary text", () => {
    const summary: PromotionSummary = {
      total_promos: 5,
      active_now_count: 2,
      scheduled_count: 1,
      expired_count: 1,
      exhausted_count: 0,
      inactive_count: 1,
      total_used: 12,
      total_discount_given: "150000.0000",
      drift_count: 0,
      total_drift_slots: 0,
      top_usage: [],
    };
    expect(buildPromoFilterChips(summary).map((c) => [c.id, c.label, c.count])).toEqual([
      ["", "Semua", 5],
      ["ACTIVE", "Aktif", 2],
      ["SCHEDULED", "Terjadwal", 1],
      ["EXPIRED", "Kedaluwarsa", 1],
      ["INACTIVE", "Nonaktif", 1],
    ]);
    expect(
      formatPromoBenefitSummary({
        promo_type: "PERCENT",
        discount_value: "10.0000",
        max_discount_amount: "25000.0000",
      }),
    ).toContain("10%");
  });
});
