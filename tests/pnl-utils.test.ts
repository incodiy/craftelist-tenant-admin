import { describe, expect, it } from "vitest";
import {
  buildPnlWaterfallData,
  computePnlPresetRange,
  computeRatioPct,
  formatDeltaPct,
  formatPct,
} from "../src/lib/pnl-utils";
import type { ProfitAndLossDto } from "../src/lib/f7-api";

const SAMPLE_PNL: ProfitAndLossDto = {
  date_from: "2026-11-01",
  date_to: "2027-01-02",
  outlet_id: null,
  gross_revenue_completed: "1206000.0000",
  tax_collected_excluded: "20000.0000",
  delivery_fee_collected_excluded: "15000.0000",
  refund_contra_revenue: "55000.0000",
  net_revenue: "1151000.0000",
  direct_cogs_actual: "522289.0000",
  gross_profit: "628711.0000",
  business_operational_expense: "777000.0000",
  payroll_expense: "0",
  waste_spoilage_expense: "48400.0000",
  waste_excluded_non_pnl: "0",
  depreciation_expense: "286100.0000",
  gateway_fee_expense: "3885.0000",
  total_operating_expenses: "1115385.0000",
  dp_forfeit_other_income: "50000.0000",
  net_business_profit: "-436674.0000",
  personal_cash_out: "524200.0000",
  po_deposit_liability_balance: "240000.0000",
  zero_cogs_orders_count: 0,
  refund_prior_period_count: 1,
  refund_prior_period_amount: "55000.0000",
  last_completed_order_date: "2027-01-01",
};

describe("pnl-utils", () => {
  it("computes timezone-safe preset ranges across year boundaries", () => {
    expect(computePnlPresetRange("today", "2027-01-02")).toEqual({ from: "2027-01-02", to: "2027-01-02" });
    expect(computePnlPresetRange("7d", "2027-01-02")).toEqual({ from: "2026-12-27", to: "2027-01-02" });
    expect(computePnlPresetRange("prev_month", "2027-01-02")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(computePnlPresetRange("year", "2027-01-02")).toEqual({ from: "2027-01-01", to: "2027-01-02" });
  });

  it("formats ratios and zero-baseline deltas honestly", () => {
    expect(computeRatioPct("50", "0")).toBeNull();
    expect(computeRatioPct("600", "1000")).toBe("60");
    expect(formatPct(null)).toBe("—");
    expect(formatDeltaPct(null)).toBe("Baru");
    expect(formatDeltaPct("12.34")).toContain("+12,3%");
  });

  it("builds waterfall steps matching exact net business profit", () => {
    const wf = buildPnlWaterfallData(SAMPLE_PNL);
    const gross = wf.find((d) => d.label === "L.Kotor");
    const net = wf.find((d) => d.label === "L.Bersih");
    expect(gross?.rawValue).toBe(628711);
    expect(net?.rawValue).toBe(-436674);
    expect(wf.some((d) => d.label === "Susut")).toBe(true);
    expect(wf.some((d) => d.label === "Fee GW")).toBe(true);
    // Zero payroll row should be skipped cleanly from waterfall.
    expect(wf.some((d) => d.label === "Gaji")).toBe(false);
  });
});
