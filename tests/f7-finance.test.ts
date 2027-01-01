import { describe, expect, it } from "vitest";
import {
  getCashLedgerDetail,
  getCashLedgerProofUrl,
  getCashLedgerSummary,
  getProfitAndLoss,
  listCashLedger,
  reverseCashLedgerEntry,
} from "../src/lib/f7-api";

describe("f7-api helpers", () => {
  it("exports typed finance ledger & P&L API functions", () => {
    expect(typeof listCashLedger).toBe("function");
    expect(typeof getCashLedgerSummary).toBe("function");
    expect(typeof getCashLedgerDetail).toBe("function");
    expect(typeof reverseCashLedgerEntry).toBe("function");
    expect(typeof getCashLedgerProofUrl).toBe("function");
    expect(typeof getProfitAndLoss).toBe("function");
  });
});
