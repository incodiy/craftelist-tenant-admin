import { describe, expect, it } from "vitest";
import {
  buildProfitFormulaText,
  buildWaterfallSteps,
  calcDelta,
  CASH_SEGMENT_META,
  CHANNEL_LABELS,
  DONUT_PALETTE,
  ENTRY_KIND_LABELS,
  formatDateId,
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

  it("builds balanced 10-step P&L waterfall including payroll_expense using semantic CSS tokens", () => {
    const pnl = {
      date_from: "2026-12-01",
      date_to: "2026-12-26",
      outlet_id: null,
      gross_revenue_completed: "181000",
      refund_contra_revenue: "0",
      net_revenue: "181000",
      direct_cogs_actual: "91027",
      gross_profit: "89973",
      business_operational_expense: "755000",
      payroll_expense: "200000",
      waste_spoilage_expense: "48000",
      dp_forfeit_other_income: "0",
      net_business_profit: "-913027",
      personal_cash_out: "450000",
      po_deposit_liability_balance: "90000",
    };
    const steps = buildWaterfallSteps(pnl);
    expect(steps).toHaveLength(10);
    expect(steps[0].actualValue).toBe(181_000);
    expect(steps[4].actualValue).toBe(89_973);
    expect(steps[7].key).toBe("payroll");
    expect(steps[7].actualValue).toBe(-200_000);
    expect(steps[9].actualValue).toBe(-913_027);
    expect(steps[9].color).toBe("var(--danger)");

    const formula = buildProfitFormulaText(pnl);
    expect(formula).toContain("Payroll Rp 200.000");
    expect(formula).toContain("-Rp 913.027");
  });

  it("provides human-readable labels for CUSTOMER_APP, PAYROLL_EXPENSE, and EMPLOYEE_CASH_ADVANCE", () => {
    expect(CHANNEL_LABELS.WEB_POS).toBe("Web POS Kasir");
    expect(CHANNEL_LABELS.CUSTOMER_APP).toBe("Aplikasi Pelanggan");
    expect(ENTRY_KIND_LABELS.PAYROLL_EXPENSE).toBe("Gaji & Payroll");
    expect(ENTRY_KIND_LABELS.EMPLOYEE_CASH_ADVANCE).toBe("Kasbon Karyawan");
    expect(ORDER_STATUS_LABELS.AWAITING_VERIFICATION).toBe("Perlu Verifikasi");
  });

  it("uses semantic CSS variables instead of hardcoded dark-mode hex colors across chart palettes", () => {
    for (const seg of Object.values(CASH_SEGMENT_META)) {
      expect(seg.color.startsWith("var(--")).toBe(true);
    }
    for (const col of DONUT_PALETTE) {
      expect(col.startsWith("var(--")).toBe(true);
    }
  });

  it("respects dynamic tenant timezone when formatting ISO timestamps", () => {
    // 2026-12-29T16:30:00Z is 2026-12-29 23:30 WIB (Jakarta), but 2026-12-30 00:30 WITA (Makassar)
    const wib = formatDateId("2026-12-29T16:30:00Z", "Asia/Jakarta");
    const wita = formatDateId("2026-12-29T16:30:00Z", "Asia/Makassar");
    expect(wib).toContain("29");
    expect(wita).toContain("30");
  });
});
