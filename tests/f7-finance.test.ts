import { describe, expect, it } from "vitest";
import { getProfitAndLoss, listCashLedger } from "../src/lib/f7-api";

describe("f7-api helpers", () => {
  it("exports typed finance API functions", () => {
    expect(typeof listCashLedger).toBe("function");
    expect(typeof getProfitAndLoss).toBe("function");
  });
});
