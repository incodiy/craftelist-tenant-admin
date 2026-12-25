import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatQty,
  getDueCountdown,
  getExpiryState,
  humanizeNotifEvent,
  sumDecimalStrings,
} from "../src/features/inventory/inventory-labels";
import { getInventoryLotDetail, getPurchaseDetail } from "../src/lib/f4-api";
import {
  listStockOpnames,
  listStockTransfers,
  listSupplierPayables,
  postStockOpname,
  receiveStockTransfer,
  recordSupplierPayment,
  shipStockTransfer,
} from "../src/lib/f6a-api";

vi.mock("../src/lib/env", () => ({
  readApiBaseUrl: () => "https://api.craftelist.test/api/v1",
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("f6a-api Wave 1.5 inventory & payables behavior", () => {
  it("sends Idempotency-Key header on opname post, transfer ship/receive, and supplier payment", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ success: true, message: "ok", data: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await postStockOpname("opn-1", "idem-opn-1");
    await shipStockTransfer("trf-1", "idem-ship-1");
    await receiveStockTransfer(
      "trf-1",
      { dest_storage_location_id: "loc-2" },
      "idem-rec-1",
    );
    await recordSupplierPayment(
      "po-1",
      { payment_method_id: "pm-1", amount: "50000" },
      "idem-pay-1",
    );

    const headers = fetchMock.mock.calls.map(
      (call) => ((call[1] as RequestInit).headers as Record<string, string>)["Idempotency-Key"],
    );
    expect(headers).toEqual(["idem-opn-1", "idem-ship-1", "idem-rec-1", "idem-pay-1"]);
  });

  it("builds pagination and filter query parameters for opnames, transfers, and payables", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ success: true, message: "ok", data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await listStockOpnames({ page: 2, per_page: 25, outlet_id: "out-1" });
    await listStockTransfers({ page: 1, per_page: 10, outlet_id: "out-2" });
    await listSupplierPayables({ include_settled: true });

    expect(fetchMock.mock.calls[0][0]).toContain("/inventory/opnames?page=2&per_page=25&outlet_id=out-1");
    expect(fetchMock.mock.calls[1][0]).toContain("/inventory/transfers?page=1&per_page=10&outlet_id=out-2");
    expect(fetchMock.mock.calls[2][0]).toContain("/purchases/payables?include_settled=true");
  });

  it("propagates 409 Conflict errors honestly without fallback data", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: false, message: "Lot kedaluwarsa tidak boleh dikirim (SP-02)" }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(shipStockTransfer("trf-exp", "idem-exp-1")).rejects.toThrow(
      "Lot kedaluwarsa tidak boleh dikirim",
    );
  });
});

describe("inventory-labels pure decimal and SP-02 expiry helpers", () => {
  it("sums decimal strings without floating-point drift", () => {
    expect(sumDecimalStrings(["0.1", "0.2", "10000.0005"])).toBe("10000.3005");
    expect(sumDecimalStrings(["50000", "-20250.25"])).toBe("29749.7500");
  });

  it("classifies expired, expiring-soon, ok, and null expiry dates accurately", () => {
    expect(getExpiryState("2026-12-20", "2026-12-25").kind).toBe("expired");
    expect(getExpiryState("2026-12-28", "2026-12-25").kind).toBe("soon");
    expect(getExpiryState("2027-01-15", "2026-12-25").kind).toBe("ok");
    expect(getExpiryState(null, "2026-12-25").kind).toBe("none");
  });

  it("formats quantities cleanly with units and humanizes notification events & due dates", () => {
    expect(formatQty("1500.0000", "gr")).toBe("1.500 gr");
    expect(formatQty("2495.5000", "ml")).toBe("2.495,5 ml");
    expect(formatQty("5.0000", "pcs")).toBe("5 pcs");
    expect(humanizeNotifEvent("EXPIRING_SOON_H3")).toBe("Kedaluwarsa ≤ 3 Hari");
    expect(humanizeNotifEvent("DIGITAL_RECEIPT")).toBe("Struk Digital");
    expect(getDueCountdown("2026-12-20", "PARTIAL", "2026-12-25")?.tone).toBe("danger");
    expect(getDueCountdown("2026-12-28", "PARTIAL", "2026-12-25")?.label).toBe("H-3");
    expect(getDueCountdown("2026-12-20", "LUNAS", "2026-12-25")).toBeNull();
  });

  it("fetches purchase and lot detail endpoints properly", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ success: true, message: "ok", data: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const auth = { token: "tok", tenantId: "ten-1" };
    await getPurchaseDetail(auth, "po-99");
    await getInventoryLotDetail(auth, "lot-42");
    expect(fetchMock.mock.calls[0][0]).toContain("/purchases/po-99");
    expect(fetchMock.mock.calls[1][0]).toContain("/inventory/lots/lot-42/movements");
  });
});
