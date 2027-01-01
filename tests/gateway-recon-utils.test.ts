import { describe, expect, it } from "vitest";
import {
  addDecimalStrings,
  channelTypeLabel,
  clearingAgingMeta,
  computeSettlementPreview,
  itemKindMeta,
  providerLabel,
  settlementJournalStatusMeta,
} from "../src/lib/gateway-recon-utils";

describe("gateway-recon-utils", () => {
  it("maps raw DB enums to Indonesian labels", () => {
    expect(providerLabel("MIDTRANS")).toBe("Midtrans");
    expect(itemKindMeta("CHARGEBACK").label).toBe("Chargeback");
    expect(channelTypeLabel("DYNAMIC_QRIS")).toBe("QRIS Dinamis");
    expect(settlementJournalStatusMeta("PRE_CUTOVER").label).toBe("Pra-Cutover");
    expect(clearingAgingMeta("GT_T2").tone).toBe("danger");
  });

  it("computes exact BigInt scale-4 totals and variance without float drift", () => {
    expect(addDecimalStrings("3500.0001", "385.0009")).toBe("3885.001");
    const res = computeSettlementPreview(
      [
        { key: "1", order_payment_id: null, item_kind: "PAYMENT", gross_amount: "500000", fee_amount: "3500", ppn_fee_amount: "385", memo: "" },
        { key: "2", order_payment_id: null, item_kind: "REFUND", gross_amount: "-100000", fee_amount: "0", ppn_fee_amount: "0", memo: "" },
      ],
      "396100",
    );
    expect(res.hasSignError).toBe(false);
    expect(res.grossTotal).toBe("400000");
    expect(res.feeTotal).toBe("3885");
    expect(res.expectedNet).toBe("396115");
    expect(res.variance).toBe("-15");
    expect(res.journalLines.some((l) => l.accountCode === "6410" && l.debit === "15")).toBe(true);
  });

  it("flags invalid item signs and handles negative net refund batch", () => {
    const bad = computeSettlementPreview(
      [{ key: "1", order_payment_id: null, item_kind: "REFUND", gross_amount: "10000", fee_amount: "0", ppn_fee_amount: "0", memo: "" }],
      "0",
    );
    expect(bad.hasSignError).toBe(true);

    const neg = computeSettlementPreview(
      [{ key: "1", order_payment_id: null, item_kind: "CHARGEBACK", gross_amount: "-50000", fee_amount: "0", ppn_fee_amount: "0", memo: "" }],
      "-50000",
    );
    expect(neg.hasSignError).toBe(false);
    expect(neg.variance).toBe("0");
    expect(neg.journalLines.some((l) => l.accountCode === "1100" && l.credit === "50000")).toBe(true);
    expect(neg.journalLines.some((l) => l.accountCode === "1110" && l.debit === "50000")).toBe(true);
  });
});
