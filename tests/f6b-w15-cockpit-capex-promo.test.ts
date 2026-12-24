import { describe, expect, it } from "vitest";
import { computeOrderPreview } from "../src/lib/f6b-api";

describe("Phase 6 Task 6b — Tax, Service Charge & Promo Pricing Preview", () => {
  it("keeps 0% UMKM non-PKP default when tax_enabled is false", () => {
    const res = computeOrderPreview({
      subtotal: 100_000,
      discountValue: 0,
      promoType: null,
      minOrderAmount: 0,
      totalQty: 2,
      taxEnabled: false,
      taxRatePct: 10,
      serviceChargePct: 0,
    });
    expect(res.discount).toBe(0);
    expect(res.serviceCharge).toBe(0);
    expect(res.tax).toBe(0);
    expect(res.total).toBe(100_000);
  });

  it("matches server-authoritative PERCENT promo + 5% service + 10% PB1 tax", () => {
    const res = computeOrderPreview({
      subtotal: 100_000,
      discountValue: 10,
      promoType: "PERCENT",
      minOrderAmount: 50_000,
      totalQty: 2,
      taxEnabled: true,
      taxRatePct: 10,
      serviceChargePct: 5,
    });
    expect(res.discount).toBe(10_000);
    expect(res.serviceCharge).toBe(4_500);
    expect(res.tax).toBe(9_450);
    expect(res.total).toBe(103_950);
  });

  it("enforces BUNDLE >= 2 items and min_order_amount", () => {
    const rejected = computeOrderPreview({
      subtotal: 120_000,
      discountValue: 12_000,
      promoType: "BUNDLE",
      minOrderAmount: 80_000,
      totalQty: 1,
      taxEnabled: false,
      taxRatePct: 0,
      serviceChargePct: 0,
    });
    expect(rejected.discount).toBe(0);

    const applied = computeOrderPreview({
      subtotal: 120_000,
      discountValue: 12_000,
      promoType: "BUNDLE",
      minOrderAmount: 80_000,
      totalQty: 2,
      taxEnabled: false,
      taxRatePct: 0,
      serviceChargePct: 0,
    });
    expect(applied.discount).toBe(12_000);
    expect(applied.total).toBe(108_000);
  });
});
