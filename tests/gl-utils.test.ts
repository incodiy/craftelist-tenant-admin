import { describe, expect, it } from "vitest";
import {
  aggregateTrialBalanceByType,
  computeJournalLinesBalance,
  glAccountTypeLabel,
  glCadenceLabel,
  glEventLabel,
  glSourceLabel,
  glStatusMeta,
  glWiringMeta,
  trimDecimalZeros,
} from "../src/lib/gl-utils";

describe("gl-utils labels & formatters", () => {
  it("maps source, event, account type, cadence, status, and wiring status to Indonesian labels", () => {
    expect(glSourceLabel("YEAR_END_CLOSE")).toBe("Tutup Buku Tahunan");
    expect(glSourceLabel("UNKNOWN_SRC")).toBe("UNKNOWN_SRC");
    expect(glEventLabel("gateway_clearing_sale")).toContain("Gateway");
    expect(glAccountTypeLabel("LIABILITY")).toBe("Liabilitas");
    expect(glCadenceLabel("QUARTERLY")).toBe("Triwulan");
    expect(glStatusMeta("POSTED")).toEqual({ label: "Terposting", tone: "success" });
    expect(glStatusMeta("DRAFT")).toEqual({ label: "Draf", tone: "neutral" });
    expect(glWiringMeta("AUTO_WIRED").label).toBe("Otomatis Aktif");
    expect(glWiringMeta("MANUAL_ONLY").tone).toBe("warning");
  });

  it("strips trailing decimal zeros cleanly", () => {
    expect(trimDecimalZeros("8500000.0000")).toBe("8500000");
    expect(trimDecimalZeros("125.50")).toBe("125.5");
    expect(trimDecimalZeros(null)).toBe("");
  });
});

describe("computeJournalLinesBalance", () => {
  it("reports balanced for valid 2+ line compound journal", () => {
    const res = computeJournalLinesBalance([
      { key: "1", account_id: "a1", outlet_id: "", debit: "100000", credit: "0", memo: "" },
      { key: "2", account_id: "a2", outlet_id: "", debit: "0", credit: "60000", memo: "" },
      { key: "3", account_id: "a3", outlet_id: "", debit: "0", credit: "40000", memo: "" },
    ]);
    expect(res.totalDebit).toBe(100000);
    expect(res.totalCredit).toBe(100000);
    expect(res.diff).toBe(0);
    expect(res.validLineCount).toBe(3);
    expect(res.isBalanced).toBe(true);
    expect(res.hasSingleSideIssue).toBe(false);
  });

  it("rejects unbalanced or single-row dual-side journal lines", () => {
    const unbalanced = computeJournalLinesBalance([
      { key: "1", account_id: "a1", outlet_id: "", debit: "50000", credit: "0", memo: "" },
      { key: "2", account_id: "a2", outlet_id: "", debit: "0", credit: "45000", memo: "" },
    ]);
    expect(unbalanced.isBalanced).toBe(false);
    expect(unbalanced.diff).toBe(5000);

    const dualSide = computeJournalLinesBalance([
      { key: "1", account_id: "a1", outlet_id: "", debit: "10000", credit: "5000", memo: "" },
      { key: "2", account_id: "a2", outlet_id: "", debit: "0", credit: "5000", memo: "" },
    ]);
    expect(dualSide.hasSingleSideIssue).toBe(true);
    expect(dualSide.isBalanced).toBe(false);

    const missingAccount = computeJournalLinesBalance([
      { key: "1", account_id: "", outlet_id: "", debit: "10000", credit: "0", memo: "" },
      { key: "2", account_id: "a2", outlet_id: "", debit: "0", credit: "10000", memo: "" },
    ]);
    expect(missingAccount.isBalanced).toBe(false);
  });
});

describe("aggregateTrialBalanceByType", () => {
  it("groups debits, credits, and endings in canonical account order", () => {
    const agg = aggregateTrialBalanceByType([
      { account_type: "ASSET", total_debit: "1500000.0000", total_credit: "200000.0000", ending_balance: "1300000.0000" },
      { account_type: "ASSET", total_debit: "500000.0000", total_credit: "0.0000", ending_balance: "500000.0000" },
      { account_type: "REVENUE", total_debit: "0.0000", total_credit: "1800000.0000", ending_balance: "1800000.0000" },
    ]);
    expect(agg).toHaveLength(5);
    expect(agg[0]).toMatchObject({ account_type: "ASSET", label: "Aset", debit: 2000000, credit: 200000, ending: 1800000 });
    expect(agg[3]).toMatchObject({ account_type: "REVENUE", label: "Pendapatan", debit: 0, credit: 1800000, ending: 1800000 });
  });
});
