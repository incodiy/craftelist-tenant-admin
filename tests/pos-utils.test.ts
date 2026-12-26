import { describe, expect, it } from "vitest";
import type { PromotionRecord } from "../src/lib/f6b-api";
import {
  buildCartLineKey,
  computePosPricing,
  formatDecimalRupiah,
  formatQtyBadge,
  formatScaledRupiah,
  parseDecimalToScaled,
  stripHtmlPreview,
  validateModifierSelection,
  validatePromoForCart,
  type PosCartLine,
} from "../src/features/pos/pos-utils";

const sampleLine: PosCartLine = {
  lineKey: buildCartLineKey("v1", ["m2", "m1"]),
  productId: "p1",
  variantId: "v1",
  sku: "RSK-06",
  name: "Roti Sobek Keju — Isi 6",
  unitPrice: "38000.0000",
  prepTimeMinutes: 10,
  poQuotaWeight: 1,
  qty: 2,
  notes: "",
  modifiers: [
    { id: "m1", name: "Extra Keju", priceDelta: "5000.0000" },
    { id: "m2", name: "Box Pita", priceDelta: "2000.0000" },
  ],
};

describe("pos-utils", () => {
  it("parses decimal strings accurately without floating point drift", () => {
    expect(parseDecimalToScaled("38000.0000")).toBe(BigInt(380000000));
    expect(formatDecimalRupiah("70000.5000")).toBe("Rp 70.001");
    expect(formatScaledRupiah(parseDecimalToScaled("0.1") + parseDecimalToScaled("0.2"))).toBe("Rp 0");
    expect(formatQtyBadge("5.0000")).toBe("5");
    expect(formatQtyBadge("1.5000")).toBe("1,5");
  });

  it("builds deterministic line keys regardless of modifier order", () => {
    expect(buildCartLineKey("v1", ["b", "a"])).toBe(buildCartLineKey("v1", ["a", "b"]));
  });

  it("computes subtotal + modifiers + percentage promo + delivery + tax exactly", () => {
    const promo: PromotionRecord = {
      id: "pr1",
      code: "HEMAT10",
      promo_type: "PERCENT",
      discount_value: "10.0000",
      min_order_amount: "50000.0000",
      quota_total: 10,
      quota_used: 2,
      valid_from: "2026-01-01T00:00:00Z",
      valid_until: "2026-12-31T23:59:59Z",
      is_active: true,
    };
    const res = computePosPricing({
      lines: [sampleLine], // (38000 + 7000) * 2 = 90000
      promo,
      promoValid: true,
      deliveryFeeRaw: "12000.0000",
      taxEnabled: true,
      taxRatePctRaw: "10.0000",
      serviceChargePctRaw: "0.0000",
    });
    expect(formatScaledRupiah(res.subtotal)).toBe("Rp 90.000");
    expect(formatScaledRupiah(res.discount)).toBe("Rp 9.000");
    expect(formatScaledRupiah(res.tax)).toBe("Rp 8.100");
    expect(formatScaledRupiah(res.deliveryFee)).toBe("Rp 12.000");
    expect(formatScaledRupiah(res.total)).toBe("Rp 101.100");
  });

  it("rejects expired, exhausted, and below-minimum promo codes honestly", () => {
    const base: PromotionRecord = {
      id: "pr1",
      code: "TEST",
      promo_type: "FIXED_AMOUNT",
      discount_value: "5000.0000",
      min_order_amount: "100000.0000",
      quota_total: 5,
      quota_used: 5,
      valid_from: "2026-01-01T00:00:00Z",
      valid_until: "2026-12-31T23:59:59Z",
      is_active: true,
    };
    expect(validatePromoForCart(base, "TEST", BigInt(2000000000), "2026-06-01").valid).toBe(false);
    expect(
      validatePromoForCart({ ...base, quota_used: 1 }, "TEST", BigInt(500000000), "2026-06-01").valid,
    ).toBe(false);
    expect(
      validatePromoForCart({ ...base, quota_used: 1, valid_until: "2026-05-01T00:00:00Z" }, "TEST", BigInt(2000000000), "2026-06-01").valid,
    ).toBe(false);
    expect(
      validatePromoForCart({ ...base, quota_used: 1 }, "TEST", BigInt(2000000000), "2026-06-01").valid,
    ).toBe(true);
  });

  it("enforces required SINGLE and MULTI modifier constraints", () => {
    const groups = [
      { id: "g1", name: "Rasa", selection_mode: "SINGLE" as const, is_required: true, min_select: 1, max_select: 1, modifiers: [] },
      { id: "g2", name: "Topping", selection_mode: "MULTI" as const, is_required: false, min_select: 0, max_select: 2, modifiers: [] },
    ];
    expect(validateModifierSelection(groups, {}).valid).toBe(false);
    expect(validateModifierSelection(groups, { g1: ["a"], g2: ["x", "y", "z"] }).valid).toBe(false);
    expect(validateModifierSelection(groups, { g1: ["a"], g2: ["x", "y"] }).valid).toBe(true);
  });

  it("strips HTML safely for compact catalog card excerpts", () => {
    expect(stripHtmlPreview("<p>Roti <strong>lembut</strong> panggang</p>")).toBe("Roti lembut panggang");
    expect(stripHtmlPreview("<script>alert(1)</script>Aman", 40)).toContain("Aman");
  });
});
