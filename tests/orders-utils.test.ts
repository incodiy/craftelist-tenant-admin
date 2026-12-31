import { describe, expect, it } from "vitest";
import {
  buildOrderFilterChips,
  buildOrderFilterChipsFromSummary,
  CHANNEL_LABELS,
  filterManualPaymentMethods,
  formatOrderDateTime,
  getOrderRoleFlags,
  hasPositiveBalance,
  ORDER_STATUS_FILTER_OPTIONS,
  ORDER_STATUS_GROUPS,
  PAYMENT_KIND_LABELS,
  scaledToWholeRupiahString,
  VERIFICATION_META,
  type OrderTableRow,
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

  it("builds human-readable quick filter chips without raw database enum labels", () => {
    const sample = [
      { id: "1", status: "IN_PRODUCTION" },
      { id: "2", status: "AWAITING_VERIFICATION" },
      { id: "3", status: "READY" },
      { id: "4", status: "IN_PRODUCTION" },
      { id: "5", status: "VOIDED" },
    ] as unknown as OrderTableRow[];
    const chips = buildOrderFilterChips(sample);
    expect(chips.map((c) => ({ id: c.id, label: c.label_id, count: c.count }))).toEqual([
      { id: "__all__", label: "Semua", count: 5 },
      { id: "AWAITING_VERIFICATION", label: "Menunggu Verifikasi", count: 1 },
      { id: "IN_PRODUCTION", label: "Produksi", count: 2 },
      { id: "READY", label: "Siap Ambil", count: 1 },
      { id: "VOIDED", label: "Dibatalkan", count: 1 },
    ]);
    for (const chip of chips) {
      expect(chip.label_id).not.toMatch(/[A-Z]+_[A-Z]+/);
    }
    const prodChip = chips.find((c) => c.id === "IN_PRODUCTION");
    expect(sample.filter((r) => prodChip?.filterFn?.(r))).toHaveLength(2);
    expect(buildOrderFilterChips([])).toEqual([]);
  });

  it("builds server-authoritative summary chips synced with status group filter options", () => {
    const chips = buildOrderFilterChipsFromSummary({
      total: 12,
      po_count: 6,
      walk_in_count: 6,
      awaiting_count: 1,
      pending_payment_count: 0,
      awaiting_verification_count: 1,
      confirmed_count: 0,
      in_prod_count: 3,
      ready_count: 2,
      completed_count: 2,
      terminal_count: 4,
      voided_count: 2,
      refunded_count: 1,
      expired_count: 1,
      outstanding_count: 3,
      gross_total: "500000.0000",
      paid_total: "334000.0000",
      outstanding_total: "166000.0000",
    });
    expect(chips.map((c) => [c.id, c.label_id, c.count])).toEqual([
      ["__all__", "Semua", 12],
      ["AWAITING_VERIFICATION", "Menunggu Verifikasi", 1],
      ["IN_PRODUCTION", "Produksi", 3],
      ["READY", "Siap Ambil", 2],
      ["COMPLETED", "Selesai", 2],
      ["VOIDED", "Dibatalkan", 2],
      ["REFUNDED", "Refund", 1],
      ["EXPIRED", "Kedaluwarsa", 1],
    ]);
    // Must not client-double-filter server-paginated results.
    for (const chip of chips) {
      expect(chip.filterFn?.({} as OrderTableRow)).toBe(true);
    }
    // Every status group used by KPI cards & pulse bar must exist in the filter dropdown options.
    const vals = new Set(ORDER_STATUS_FILTER_OPTIONS.map((o) => o.value));
    for (const group of Object.values(ORDER_STATUS_GROUPS)) {
      expect(vals.has(group)).toBe(true);
    }
    expect(buildOrderFilterChipsFromSummary(null)).toEqual([]);
  });
});
