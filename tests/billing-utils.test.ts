import { describe, expect, it } from "vitest";
import {
  annualSavingsPct,
  canCheckoutBilling,
  canViewBilling,
  formatQuotaLabel,
  generateCheckoutIdempotencyKey,
  getBillingCycleLabel,
  getBillingModeLabel,
  getInvoiceStatusMeta,
  getSubscriptionStatusMeta,
  isGraceOrExpired,
} from "../src/features/settings/billing-config";

describe("billing-config helpers", () => {
  it("maps actual PG16 billing_mode, billing_cycle, subscription_status, and invoice_status enums", () => {
    expect(getBillingModeLabel("INTERNAL_COMPED")).toBe("Gratis Internal");
    expect(getBillingModeLabel("TRIAL")).toBe("Uji Coba Gratis");
    expect(getBillingModeLabel("PAID")).toBe("Berbayar");

    expect(getBillingCycleLabel("MONTHLY")).toContain("30 hari");
    expect(getBillingCycleLabel("ANNUAL")).toContain("365 hari");

    expect(getSubscriptionStatusMeta("GRACE_PERIOD").tone).toBe("warning");
    expect(getSubscriptionStatusMeta("EXPIRED").tone).toBe("danger");
    expect(getSubscriptionStatusMeta("CANCELLED").tone).toBe("danger");
    expect(getSubscriptionStatusMeta("ACTIVE").tone).toBe("success");

    expect(getInvoiceStatusMeta("PENDING").tone).toBe("warning");
    expect(getInvoiceStatusMeta("PAID").tone).toBe("success");
    expect(getInvoiceStatusMeta("VOID").tone).toBe("neutral");
  });

  it("enforces OWNER-only checkout and manager-only read RBAC", () => {
    expect(canViewBilling("OWNER")).toBe(true);
    expect(canViewBilling("ADMIN_OUTLET")).toBe(true);
    expect(canViewBilling("CASHIER")).toBe(false);
    expect(canViewBilling("KITCHEN_WAREHOUSE")).toBe(false);

    expect(canCheckoutBilling("OWNER")).toBe(true);
    expect(canCheckoutBilling("ADMIN_OUTLET")).toBe(false);
    expect(canCheckoutBilling("CASHIER")).toBe(false);
  });

  it("identifies SP-04 grace/expired states accurately", () => {
    expect(isGraceOrExpired("GRACE_PERIOD")).toBe(true);
    expect(isGraceOrExpired("EXPIRED")).toBe(true);
    expect(isGraceOrExpired("CANCELLED")).toBe(true);
    expect(isGraceOrExpired("ACTIVE")).toBe(false);
    expect(isGraceOrExpired("TRIAL")).toBe(false);
  });

  it("computes annual savings safely and generates idempotency keys >= 8 chars", () => {
    expect(annualSavingsPct("149000", "1490000")).toBe(17);
    expect(annualSavingsPct("0", "0")).toBe(0);
    expect(annualSavingsPct("bad", "100")).toBe(0);
    expect(formatQuotaLabel(2, 0)).toBe("2 / ∞");
    expect(formatQuotaLabel(2, 5)).toBe("2 / 5");
    const k1 = generateCheckoutIdempotencyKey("PRO", "ANNUAL");
    const k2 = generateCheckoutIdempotencyKey("PRO", "ANNUAL");
    expect(k1.length).toBeGreaterThanOrEqual(8);
    expect(k1).not.toBe(k2);
  });
});
