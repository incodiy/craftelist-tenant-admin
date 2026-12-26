import { describe, expect, it } from "vitest";
import {
  buildWaterfallSteps,
  calcDelta,
  CHANNEL_LABELS,
  formatRpCompact,
  ORDER_STATUS_LABELS,
  validateCustomRange,
} from "../src/features/cockpit/cockpit-utils";

describe("Owner Cockpit utilities & label mappings", () => {
  it("computes delta percentages safely without dividing by zero", () => {
    expect(calcDelta(0, 0)).toEqual({ label: "0%", direction: "flat" });
    expect(calcDelta(125_000, 0)).toEqual({ label: "Baru", direction: "new" });
    expect(calcDelta(150_000, 100_000)).toEqual({ label: "+50,0%", direction: "up" });
    expect(calcDelta(75_000, 100_000)).toEqual({ label: "-25,0%", direction: "down" });
  });

  it("formats compact Rupiah amounts for chart axes", () => {
    expect(formatRpCompact("11380903")).toBe("Rp 11,4 jt");
    expect(formatRpCompact("90000")).toBe("Rp 90 rb");
    expect(formatRpCompact("0")).toBe("Rp 0");
    expect(formatRpCompact("-450000")).toBe("-Rp 450 rb");
  });

  it("validates custom date ranges against reversal and >366 day limit", () => {
    expect(validateCustomRange("", "2026-12-26")).not.toBeNull();
    expect(validateCustomRange("2026-12-26", "2026-12-20")).not.toBeNull();
    expect(validateCustomRange("2025-01-01", "2026-12-26")).not.toBeNull();
    expect(validateCustomRange("2026-01-01", "2026-12-26")).toBeNull();
  });

  it("builds balanced P&L waterfall steps matching backend totals", () => {
    const steps = buildWaterfallSteps({
      date_from: "2026-12-01",
      date_to: "2026-12-26",
      outlet_id: null,
      gross_revenue_completed: "181000",
      refund_contra_revenue: "0",
      net_revenue: "181000",
      direct_cogs_actual: "91027",
      gross_profit: "89973",
      business_operational_expense: "755000",
      waste_spoilage_expense: "48000",
      dp_forfeit_other_income: "0",
      net_business_profit: "-713027",
      personal_cash_out: "450000",
      po_deposit_liability_balance: "90000",
    });
    expect(steps).toHaveLength(9);
    expect(steps[0].actualValue).toBe(181_000);
    expect(steps[4].actualValue).toBe(89_973);
    expect(steps[8].actualValue).toBe(-713_027);
    expect(steps[8].color).toBe("#EF4444");
  });

  it("provides human-readable labels for channels and statuses", () => {
    expect(CHANNEL_LABELS.WEB_POS).toBe("Web POS Kasir");
    expect(ORDER_STATUS_LABELS.AWAITING_VERIFICATION).toBe("Perlu Verifikasi");
  });
});
