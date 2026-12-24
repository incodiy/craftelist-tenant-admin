import { describe, expect, it } from "vitest";
import {
  createStockOpname,
  createStockTransfer,
  getWasteAnalytics,
  listStockOpnames,
  listStockTransfers,
  listSupplierPayables,
  postStockOpname,
  receiveStockTransfer,
  recordSupplierPayment,
  shipStockTransfer,
} from "../src/lib/f6a-api";

describe("f6a-api Wave 1.5 inventory & payables helpers", () => {
  it("exports typed opname, waste analytics, transfer, and payable API clients", () => {
    expect(typeof listStockOpnames).toBe("function");
    expect(typeof createStockOpname).toBe("function");
    expect(typeof postStockOpname).toBe("function");
    expect(typeof getWasteAnalytics).toBe("function");
    expect(typeof listStockTransfers).toBe("function");
    expect(typeof createStockTransfer).toBe("function");
    expect(typeof shipStockTransfer).toBe("function");
    expect(typeof receiveStockTransfer).toBe("function");
    expect(typeof listSupplierPayables).toBe("function");
    expect(typeof recordSupplierPayment).toBe("function");
  });
});
