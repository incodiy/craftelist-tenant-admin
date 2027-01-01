import { describe, expect, it } from "vitest";
import {
  buildSuggestedInvoicePrefix,
  computePresetAmount,
  describeCashPnlImpact,
  formatDaysOverdueLabel,
  getAgingBucketLabel,
  getReceivableStatusMeta,
  toJakartaNoonIso,
} from "../src/lib/payables-ar-utils";

describe("payables-ar-utils (Enh-27)", () => {
  it("computes payment preset amounts accurately", () => {
    expect(computePresetAmount("82150", 25)).toBe("20538");
    expect(computePresetAmount("82150", 50)).toBe("41075");
    expect(computePresetAmount("82150", 100)).toBe("82150");
    expect(computePresetAmount("0", 50)).toBe("0");
    expect(computePresetAmount("-10", 100)).toBe("0");
  });

  it("maps aging buckets and overdue labels in Indonesian", () => {
    expect(getAgingBucketLabel("not_due")).toBe("Belum Jatuh Tempo");
    expect(getAgingBucketLabel("d1_7")).toBe("Lewat 1–7 Hr");
    expect(getAgingBucketLabel("gt_30")).toBe("Lewat >30 Hr");
    expect(formatDaysOverdueLabel(4, "2026-12-29")).toBe("Lewat 4 hr");
    expect(formatDaysOverdueLabel(0, null)).toBe("Tanpa tempo");
    expect(formatDaysOverdueLabel(0, "2027-01-10")).toBe("Aktif");
  });

  it("formats Jakarta noon ISO timestamp and invoice prefix", () => {
    expect(toJakartaNoonIso("2027-01-02")).toBe("2027-01-02T12:00:00+07:00");
    expect(toJakartaNoonIso("bad-date")).toBeUndefined();
    expect(buildSuggestedInvoicePrefix("2027-01-02")).toBe("INV-B2B-202701-");
  });

  it("returns distinct AP and AR cash/P&L impact notes and status meta", () => {
    expect(describeCashPnlImpact("AP").cashImpact).toContain("SUPPLIER_PAYMENT");
    expect(describeCashPnlImpact("AR").cashImpact).toContain("AR_PAYMENT");
    expect(getReceivableStatusMeta("OVERDUE").tone).toBe("danger");
    expect(getReceivableStatusMeta("PAID").label).toBe("Lunas");
  });
});
