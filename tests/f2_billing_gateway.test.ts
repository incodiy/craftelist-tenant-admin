import { describe, expect, it } from "vitest";
import { GATEWAY_PROVIDERS, isQuotaExceeded } from "../src/lib/gateway-rules";

describe("W-10 billing & payment gateway rules", () => {
  it("exposes supported BYO providers", () => {
    expect(GATEWAY_PROVIDERS).toEqual(["XENDIT", "MIDTRANS"]);
  });

  it("evaluates quota limits with 0 treated as unlimited", () => {
    expect(isQuotaExceeded(1, 2)).toBe(false);
    expect(isQuotaExceeded(2, 2)).toBe(true);
    expect(isQuotaExceeded(99, 0)).toBe(false);
  });
});
