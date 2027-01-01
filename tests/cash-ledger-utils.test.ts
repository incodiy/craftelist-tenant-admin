import { describe, expect, it } from "vitest";
import {
  ALL_CASH_ENTRY_KINDS,
  buildCashDatePresetRange,
  canReverseCashEntry,
  CASH_ENTRY_RULES,
  describePnlImpact,
  getEntryKindLabel,
  getManualKindsForAllocation,
  getSourceModuleLink,
  localDateTimeToIsoUtc,
  MANUAL_CASH_ENTRY_KINDS,
} from "../src/lib/cash-ledger-utils";

describe("cash-ledger-utils", () => {
  it("covers all 12 DB entry kinds with Indonesian labels", () => {
    expect(ALL_CASH_ENTRY_KINDS).toHaveLength(12);
    expect(MANUAL_CASH_ENTRY_KINDS).toHaveLength(4);
    for (const kind of ALL_CASH_ENTRY_KINDS) {
      const label = getEntryKindLabel(kind);
      expect(label).not.toBe(kind);
      expect(label.length).toBeGreaterThan(3);
      expect(CASH_ENTRY_RULES[kind]).toBeDefined();
    }
  });

  it("filters manual entry kinds strictly by allocation", () => {
    expect(getManualKindsForAllocation("")).toEqual([]);
    expect(getManualKindsForAllocation("BISNIS")).toEqual([
      "OPERATIONAL_EXPENSE",
      "CAPITAL_INJECTION",
      "PO_DEPOSIT_LIABILITY",
    ]);
    expect(getManualKindsForAllocation("PRIBADI")).toEqual(["OWNER_DRAW"]);
  });

  it("describes P&L impact honestly per SP-07", () => {
    expect(describePnlImpact("", "").badge).toContain("Wajib");
    expect(describePnlImpact("PRIBADI", "OWNER_DRAW").badge).toBe("Di Luar P&L");
    expect(describePnlImpact("BISNIS", "OPERATIONAL_EXPENSE").badge).toBe("Masuk Beban P&L");
    expect(describePnlImpact("BISNIS", "CAPITAL_INJECTION").badge).toBe("Ekuitas / Modal");
    expect(describePnlImpact("BISNIS", "PO_DEPOSIT_LIABILITY").badge).toBe("Titipan Kewajiban");
  });

  it("maps source module links accurately", () => {
    expect(getSourceModuleLink("supplier_payments")?.href).toBe("/finance/payables-ar");
    expect(getSourceModuleLink("receivable_payments")?.href).toBe("/finance/payables-ar");
    expect(getSourceModuleLink("capex_assets")?.href).toBe("/finance/capex");
    expect(getSourceModuleLink("payroll_runs")?.href).toBe("/hr/payroll");
    expect(getSourceModuleLink("employee_cash_advances")?.href).toBe("/hr/payroll");
    expect(getSourceModuleLink("orders")?.href).toBe("/orders");
    expect(getSourceModuleLink(null)).toBeNull();
  });

  it("enforces reversal eligibility guards", () => {
    const manualBiz = { allocation: "BISNIS", ref_table: null, reversal_of_id: null, is_reversed: false };
    expect(canReverseCashEntry(manualBiz, true, false)).toBe(true);
    expect(canReverseCashEntry(manualBiz, false, false)).toBe(false);
    expect(canReverseCashEntry(manualBiz, false, true)).toBe(true);

    expect(canReverseCashEntry({ ...manualBiz, allocation: "PRIBADI" }, true, false)).toBe(false);
    expect(canReverseCashEntry({ ...manualBiz, allocation: "PRIBADI" }, true, true)).toBe(true);
    expect(canReverseCashEntry({ ...manualBiz, ref_table: "supplier_payments" }, true, true)).toBe(false);
    expect(canReverseCashEntry({ ...manualBiz, reversal_of_id: "abc" }, true, true)).toBe(false);
    expect(canReverseCashEntry({ ...manualBiz, is_reversed: true }, true, true)).toBe(false);
  });

  it("builds date presets and converts WIB local datetime to ISO UTC", () => {
    expect(buildCashDatePresetRange("7d", "2027-01-10")).toEqual({
      dateFrom: "2027-01-04",
      dateTo: "2027-01-10",
    });
    expect(buildCashDatePresetRange("month", "2027-01-10")).toEqual({
      dateFrom: "2027-01-01",
      dateTo: "2027-01-10",
    });
    expect(buildCashDatePresetRange("all", "2027-01-10")).toEqual({
      dateFrom: "",
      dateTo: "",
    });
    expect(localDateTimeToIsoUtc("2027-01-02T09:30")).toBe("2027-01-02T02:30:00.000Z");
  });
});
