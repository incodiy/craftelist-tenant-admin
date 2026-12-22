import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addOrderPayment,
  closeShift,
  createOrder,
  openShift,
  upsertPoQuota,
  verifyOrderPayment,
  voidOrRefundOrder,
} from "../src/lib/f5-api";

vi.mock("../src/lib/env", () => ({
  readApiBaseUrl: () => "https://api.craftelist.test/api/v1",
}));

const auth = { token: "tok-f5", tenantId: "tenant-1" };

afterEach(() => {
  vi.unstubAllGlobals();
});

function okJson(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ success: true, message: "ok", data }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("f5-api shifts, PO quotas, web POS, and void/refund client", () => {
  it("sends Idempotency-Key on openShift and forwards SP-08 variance reason on closeShift", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okJson({ id: "sh-1", status: "OPEN" }, 201))
      .mockResolvedValueOnce(okJson({ id: "sh-1", status: "CLOSED" }));
    vi.stubGlobal("fetch", fetchMock);

    await openShift(auth, { outlet_id: "o-1", opening_cash: "200000" }, "idem-shift-1");
    const [url1, init1] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url1).toBe("https://api.craftelist.test/api/v1/shifts/open");
    expect((init1.headers as Record<string, string>)["Idempotency-Key"]).toBe("idem-shift-1");

    await closeShift(auth, "sh-1", {
      actual_counted_cash: "198000",
      variance_reason: "Selisih kembalian",
    });
    const [url2, init2] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url2).toBe("https://api.craftelist.test/api/v1/shifts/sh-1/close");
    expect(String(init2.body)).toContain("Selisih kembalian");
  });

  it("upserts weighted daily PO quota via PUT /po-quotas", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(okJson({ id: "q-1", quota_limit: 40 }));
    vi.stubGlobal("fetch", fetchMock);

    await upsertPoQuota(auth, { outlet_id: "o-1", target_date: "2026-12-25", quota_limit: 40 });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.craftelist.test/api/v1/po-quotas");
    expect(init.method).toBe("PUT");
  });

  it("sends OrderItemInput.notes and Idempotency-Key on createOrder", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(okJson({ id: "ord-1" }, 201));
    vi.stubGlobal("fetch", fetchMock);

    await createOrder(
      auth,
      {
        outlet_id: "o-1",
        channel: "WEB_POS",
        order_type: "WALK_IN",
        fulfillment_type: "PICKUP",
        items: [{ product_variant_id: "v-1", qty: "1", notes: "Potong 8" }],
      },
      "idem-ord-1",
    );
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.craftelist.test/api/v1/orders");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("idem-ord-1");
    expect(String(init.body)).toContain("Potong 8");
  });

  it("supports payment verification and SP-09 void/refund calls", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okJson({ id: "pay-1" }, 201))
      .mockResolvedValueOnce(okJson({ id: "ord-1", status: "CONFIRMED" }))
      .mockResolvedValueOnce(okJson({ id: "ord-1", status: "VOIDED" }));
    vi.stubGlobal("fetch", fetchMock);

    await addOrderPayment(
      auth,
      "ord-1",
      { payment_method_id: "pm-1", payment_kind: "DEPOSIT_DP", amount: "50000" },
      "idem-pay-1",
    );
    await verifyOrderPayment(auth, "ord-1", "pay-1", "APPROVE", "Bukti cocok");
    await voidOrRefundOrder(
      auth,
      "ord-1",
      { action: "VOID", void_reason_kind: "DAMAGED_FOOD_RETURN", reason: "Kemasan rusak" },
      "idem-void-1",
    );

    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://api.craftelist.test/api/v1/orders/ord-1/payments/pay-1/verify",
    );
    expect(fetchMock.mock.calls[2][0]).toBe(
      "https://api.craftelist.test/api/v1/orders/ord-1/void-or-refund",
    );
  });
});
