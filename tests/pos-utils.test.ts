import { describe, expect, it } from "vitest";
import type { PromotionRecord } from "../src/lib/f6b-api";
import {
  buildCartLineKey,
  buildUniqueQuickCashOptions,
  buildZonedIsoString,
  computePoScheduleDefaults,
  computePosPricing,
  evaluateCartConflicts,
  formatDecimalRupiah,
  formatQtyBadge,
  formatScaledRupiah,
  getTodayIsoInTimezone,
  parseDecimalToScaled,
  resolvePreviewDeliveryFee,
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
      channel_scope: "ALL",
      bundle_min_qty: 2,
      bundle_items: [],
      quota_total: 10,
      quota_used: 2,
      valid_from: "2026-01-01T00:00:00Z",
      valid_until: "2030-12-31T23:59:59Z",
      is_active: true,
      effective_status: "ACTIVE",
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
      channel_scope: "ALL",
      bundle_min_qty: 2,
      bundle_items: [],
      quota_total: 5,
      quota_used: 5,
      valid_from: "2026-01-01T00:00:00Z",
      valid_until: "2030-12-31T23:59:59Z",
      is_active: true,
      effective_status: "ACTIVE",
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

  it("computes PO start and serving defaults from lead time and batch prep minutes", () => {
    const fixedNow = new Date("2026-12-26T08:12:00");
    const def = computePoScheduleDefaults(
      [
        { prepTimeMinutes: 15, poLeadTimeHours: 4, recipePrepMinutes: 180 },
        { prepTimeMinutes: 5, poLeadTimeHours: 48, recipePrepMinutes: 1500 },
      ],
      fixedNow,
    );
    expect(def.maxLeadHours).toBe(48);
    expect(def.maxPrepMinutes).toBe(1500);
    expect(def.servingDateIso).toBe("2026-12-28");
    expect(def.servingTimeLocal).toBe("08:30");
    expect(def.productionStartDateIso).toBe("2026-12-27");
  });

  it("clamps PO production start date to today when batch prep exceeds lead time", () => {
    const fixedNow = new Date("2026-12-26T10:00:00");
    const def = computePoScheduleDefaults(
      [{ prepTimeMinutes: 0, poLeadTimeHours: 2, recipePrepMinutes: 300 }],
      fixedNow,
    );
    expect(def.productionStartDateIso).toBe("2026-12-26");
  });

  it("resolves delivery fee with zone flat_fee precedence over courier default_fee", () => {
    expect(resolvePreviewDeliveryFee("15000.0000", "12000.0000")).toBe("15000.0000");
    expect(resolvePreviewDeliveryFee("", "12000.0000")).toBe("12000.0000");
    expect(resolvePreviewDeliveryFee(null, "18000.0000")).toBe("18000.0000");
    expect(resolvePreviewDeliveryFee(undefined, undefined)).toBe("0");
  });
});

import { isWalkInStockExceeded as _exceeded } from "../src/features/pos/pos-utils";
describe("isWalkInStockExceeded", () => {
  it("blocks WALK_IN add at stock limit", () => {
    expect(_exceeded("WALK_IN", "5.0000", 5)).toBe(true);
    expect(_exceeded("WALK_IN", "5.0000", 4)).toBe(false);
  });
  it("never blocks PRE_ORDER or unknown stock", () => {
    expect(_exceeded("PRE_ORDER", "0", 9)).toBe(false);
    expect(_exceeded("WALK_IN", null, 9)).toBe(false);
  });
});

describe("POS P0/P1 overhaul helpers", () => {
  it("rejects BUNDLE promo when totalQty < 2 and accepts at >= 2 (P1-1)", () => {
    const bundle: PromotionRecord = {
      id: "pr-b",
      code: "BUND2",
      promo_type: "BUNDLE",
      discount_value: "10000.0000",
      min_order_amount: "0.0000",
      channel_scope: "ALL",
      bundle_min_qty: 2,
      bundle_items: [],
      quota_total: 10,
      quota_used: 0,
      valid_from: "2026-01-01T00:00:00Z",
      valid_until: "2030-12-31T23:59:59Z",
      is_active: true,
      effective_status: "ACTIVE",
    };
    expect(validatePromoForCart(bundle, "BUND2", BigInt(500000000), "2026-06-01", 1).valid).toBe(false);
    expect(validatePromoForCart(bundle, "BUND2", BigInt(500000000), "2026-06-01", 2).valid).toBe(true);
  });

  it("generates unique quick-cash denominations without duplicates (P1-7)", () => {
    const opts50 = buildUniqueQuickCashOptions(50_000);
    const vals50 = opts50.map((o) => o.val);
    expect(vals50[0]).toBe(50_000);
    expect(new Set(vals50).size).toBe(vals50.length);
    const opts45 = buildUniqueQuickCashOptions(45_000);
    expect(opts45[1].val).toBe(50_000);
  });

  it("converts tenant wall-clock time accurately across WIB/WITA/WIT (P0-14)", () => {
    expect(buildZonedIsoString("2026-12-30", "01:00", "Asia/Jakarta")).toBe("2026-12-29T18:00:00.000Z");
    expect(buildZonedIsoString("2026-12-30", "01:00", "Asia/Makassar")).toBe("2026-12-29T17:00:00.000Z");
    expect(getTodayIsoInTimezone("Asia/Jakarta", new Date("2026-12-29T18:00:00.000Z"))).toBe("2026-12-30");
  });

  it("detects mode incompatibility, out-of-stock, insufficient stock, and price drift on tab switch (P0-11, P1-11)", () => {
    const lines: PosCartLine[] = [
      { ...sampleLine, lineKey: "v-po::", variantId: "v-po", qty: 2, unitPrice: "30000.0000" },
      { ...sampleLine, lineKey: "v-oos::", variantId: "v-oos", qty: 1, unitPrice: "20000.0000" },
      { ...sampleLine, lineKey: "v-low::", variantId: "v-low", qty: 5, unitPrice: "15000.0000" },
      { ...sampleLine, lineKey: "v-prc::", variantId: "v-prc", qty: 1, unitPrice: "10000.0000" },
    ];
    const baseAvail = {
      product_id: "p1", linked_inventory_item_id: "i1", product_name: "Test", variant_name: "Reg",
      sku_code: "SKU", is_ready_stock_enabled: true, is_preorder_enabled: true, is_active: true,
      product_available: true, has_expiring_soon: false,
    };
    const conflicts = evaluateCartConflicts(lines, [
      { ...baseAvail, variant_id: "v-po", product_fulfillment_mode: "MADE_TO_ORDER_PO", mode_compatible: false, selling_price: "30000.0000", available_qty: "0.0000" },
      { ...baseAvail, variant_id: "v-oos", product_fulfillment_mode: "HYBRID", mode_compatible: true, selling_price: "20000.0000", available_qty: "0.0000" },
      { ...baseAvail, variant_id: "v-low", product_fulfillment_mode: "HYBRID", mode_compatible: true, selling_price: "15000.0000", available_qty: "2.0000" },
      { ...baseAvail, variant_id: "v-prc", product_fulfillment_mode: "HYBRID", mode_compatible: true, selling_price: "12000.0000", available_qty: "10.0000" },
    ], "WALK_IN");
    expect(conflicts.map((c) => c.reason)).toEqual([
      "INCOMPATIBLE_MODE",
      "OUT_OF_STOCK",
      "INSUFFICIENT_STOCK",
      "PRICE_CHANGED",
    ]);
  });
});
