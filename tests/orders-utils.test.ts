import { describe, expect, it } from "vitest";
import {
  CHANNEL_LABELS,
  filterManualPaymentMethods,
  formatOrderDateTime,
  getOrderRoleFlags,
  hasPositiveBalance,
  PAYMENT_KIND_LABELS,
  scaledToWholeRupiahString,
  VERIFICATION_META,
} from "../src/features/orders/orderColumns";

describe("Orders & Pre-Order Enh-17 Guards", () => {
  it("matches PostgreSQL enum values for channels, payment kinds, and verification statuses (P0-3)", () => {
    expect(CHANNEL_LABELS.WEB_POS).toBe("Web POS");
    expect(CHANNEL_LABELS.DESKTOP_POS).toBe("Desktop POS");
    expect(CHANNEL_LABELS.MOBILE_POS).toBe("Mobile POS");
    expect(PAYMENT_KIND_LABELS.FULL).toBeDefined();
    expect(PAYMENT_KIND_LABELS.DEPOSIT_DP).toBeDefined();
    expect(PAYMENT_KIND_LABELS.BALANCE_SETTLEMENT).toBeDefined();
    expect(PAYMENT_KIND_LABELS.REFUND).toBeDefined();
    expect(PAYMENT_KIND_LABELS.DP_FORFEIT).toBeDefined();
    expect(VERIFICATION_META.VERIFIED.tone).toBe("success");
    expect(VERIFICATION_META.AUTO_VERIFIED.tone).toBe("success");
    expect(VERIFICATION_META.PENDING_MANUAL.tone).toBe("warning");
    expect(VERIFICATION_META.REJECTED.tone).toBe("danger");
  });

  it("enforces fail-closed RBAC when role is null, empty, or unknown (P0-2)", () => {
    for (const r of [null, undefined, "", "UNKNOWN_ROLE"]) {
      const f = getOrderRoleFlags(r);
      expect(f.isOwnerOrAdmin).toBe(false);
      expect(f.canVerifyOrSettle).toBe(false);
      expect(f.canAdvanceKitchen).toBe(false);
      expect(f.canVoidOrRefund).toBe(false);
    }
    expect(getOrderRoleFlags("CASHIER").canVerifyOrSettle).toBe(true);
    expect(getOrderRoleFlags("CASHIER").canVoidOrRefund).toBe(false);
    expect(getOrderRoleFlags("KITCHEN_WAREHOUSE").canAdvanceKitchen).toBe(true);
    expect(getOrderRoleFlags("KITCHEN_WAREHOUSE").canVerifyOrSettle).toBe(false);
    expect(getOrderRoleFlags("OWNER").canVoidOrRefund).toBe(true);
    expect(getOrderRoleFlags("ADMIN_OUTLET").canVoidOrRefund).toBe(true);
    expect(getOrderRoleFlags("CUSTOMER", true).canVoidOrRefund).toBe(true);
  });

  it("filters out inactive and automated gateway payment methods (P0-4)", () => {
    const out = filterManualPaymentMethods([
      { id: "1", channel_type: "CASH", is_active: true },
      { id: "2", channel_type: "STATIC_QRIS", is_active: true },
      { id: "3", channel_type: "MANUAL_TRANSFER", is_active: false },
      { id: "4", channel_type: "DYNAMIC_QRIS", is_active: true },
      { id: "5", channel_type: "VIRTUAL_ACCOUNT", is_active: true },
      { id: "6", channel_type: "EWALLET", is_active: true },
    ]);
    expect(out.map((m) => m.id)).toEqual(["1", "2"]);
  });

  it("formats timestamps using explicit tenant IANA timezone and computes exact BigInt balance", () => {
    const wib = formatOrderDateTime("2026-12-30T00:15:00Z", "Asia/Jakarta");
    const wit = formatOrderDateTime("2026-12-30T00:15:00Z", "Asia/Jayapura");
    expect(wib).toContain("07");
    expect(wit).toContain("09");
    expect(hasPositiveBalance("0.0000")).toBe(false);
    expect(hasPositiveBalance("15000.0000")).toBe(true);
    expect(scaledToWholeRupiahString(BigInt(350005000))).toBe("35001");
  });
});
