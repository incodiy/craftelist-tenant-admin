import { describe, expect, it } from "vitest";
import { pickRecommendedPoEvent } from "../src/lib/f6c-api";

describe("Phase 6 Task 6c — Multi-Channel Notifications & Digital Receipt", () => {
  it("maps PO lifecycle statuses to the right notification event_type", () => {
    expect(pickRecommendedPoEvent("CONFIRMED")).toBe("PO_CONFIRMED");
    expect(pickRecommendedPoEvent("IN_PRODUCTION")).toBe("PO_IN_PRODUCTION");
    expect(pickRecommendedPoEvent("READY")).toBe("PO_READY");
    expect(pickRecommendedPoEvent("COMPLETED")).toBe("DIGITAL_RECEIPT");
    expect(pickRecommendedPoEvent("PENDING_PAYMENT")).toBe("DIGITAL_RECEIPT");
  });
});
