import { afterEach, describe, expect, it, vi } from "vitest";
import {
  completeProductionBatch,
  createPurchase,
  getInventoryAlerts,
  getMaterialShortages,
  listInventoryLots,
  writeOffInventoryLot,
} from "../src/lib/f4-api";

vi.mock("../src/lib/env", () => ({
  readApiBaseUrl: () => "https://api.craftelist.test/api/v1",
}));

const auth = { token: "tok-test", tenantId: "tenant-1" };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("f4-api purchasing, FEFO lots, production batches, and alerts client", () => {
  it("sends Idempotency-Key header on createPurchase", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, message: "ok", data: { id: "po-1" } }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createPurchase(
      auth,
      {
        outlet_id: "out-1",
        supplier_id: "sup-1",
        purchase_date: "2026-12-22",
        payment_status: "LUNAS",
        items: [
          {
            inventory_item_id: "item-1",
            qty_purchased: "1",
            qty_base_received: "300",
            pack_price: "10000",
            actual_total_cost: "10000",
            lot_code: "LOT-001",
            storage_location_id: "loc-1",
          },
        ],
      },
      "idem-po-12345",
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.craftelist.test/api/v1/purchases");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("idem-po-12345");
  });

  it("filters inventory lots by outlet and expiring_within_days", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, message: "ok", data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await listInventoryLots(auth, { outletId: "out-1", expiringWithinDays: 7 });
    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("outlet_id=out-1");
    expect(url).toContain("expiring_within_days=7");
  });

  it("posts write-off with Idempotency-Key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, message: "ok", data: { value_written_off: "2000.0000" } }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await writeOffInventoryLot(
      auth,
      {
        inventory_lot_id: "lot-1",
        waste_reason_id: "wr-1",
        qty_written_off: "100",
        source_context: "EXPIRED",
      },
      "idem-wo-12345",
    );
    expect(res.data.value_written_off).toBe("2000.0000");
  });

  it("completes batch with actual_yield_qty = 0 and waste_reason_id", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: { status: "FAILED_WRITTEN_OFF", waste_spoilage_expense: "4000.0000" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await completeProductionBatch(
      auth,
      "batch-1",
      { actual_yield_qty: "0", waste_reason_id: "wr-1" },
      "idem-batch-001",
    );
    expect(res.data.status).toBe("FAILED_WRITTEN_OFF");
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://api.craftelist.test/api/v1/production/batches/batch-1/complete",
    );
  });

  it("fetches alerts and material shortages and propagates 409 honestly", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, message: "ok", data: { generated_at: "2026-12-22T00:00:00Z", alerts: [] } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, message: "ok", data: { source_warehouse_id: "wh-1", items: [] } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false, message: "Transisi status ilegal (409)" }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await getInventoryAlerts(auth);
    await getMaterialShortages(auth, "out-1", "2026-12-22", "2026-12-29");
    await expect(
      completeProductionBatch(auth, "bad-batch", { actual_yield_qty: "1" }, "idem-bad-0001"),
    ).rejects.toThrow("Transisi status ilegal");
  });
});
