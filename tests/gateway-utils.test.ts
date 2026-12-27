import { describe, expect, it } from "vitest";
import {
  buildFullWebhookUrl,
  getKycStatusMeta,
  getProviderLabel,
  validateGatewayForm,
} from "../src/features/settings/gateway-config";
import {
  checkKeyPrefixWarning,
  previewGrossUpFee,
} from "../src/features/settings/gateway/types";

describe("gateway-config helpers", () => {
  it("maps provider labels and PG16 KYC statuses to plain Indonesian", () => {
    expect(getProviderLabel("XENDIT")).toBe("Xendit");
    expect(getProviderLabel("MIDTRANS")).toBe("Midtrans");
    expect(getKycStatusMeta("NOT_STARTED").label).toBe("Belum Dimulai");
    expect(getKycStatusMeta("PENDING").tone).toBe("warning");
    expect(getKycStatusMeta("VERIFIED").tone).toBe("success");
    expect(getKycStatusMeta("REJECTED").tone).toBe("danger");
  });

  it("validates provider credentials strictly", () => {
    expect(
      validateGatewayForm({
        provider: "XENDIT",
        apiKey: "xnd_test_1234",
        webhookSecret: "whsec_1234",
      }),
    ).toBeNull();
    expect(
      validateGatewayForm({
        provider: "UNKNOWN",
        apiKey: "xnd_test_1234",
        webhookSecret: "whsec_1234",
      }),
    ).not.toBeNull();
    expect(
      validateGatewayForm({
        provider: "MIDTRANS",
        apiKey: "ab",
        webhookSecret: "whsec_1234",
      }),
    ).not.toBeNull();
    expect(
      validateGatewayForm({
        provider: "MIDTRANS",
        apiKey: "mid_test_1234",
        webhookSecret: "x",
      }),
    ).not.toBeNull();
  });

  it("builds webhook URLs cleanly from .env base URL without duplicating /api/v1", () => {
    expect(
      buildFullWebhookUrl("https://api.bakery.id/api/v1/", "/api/v1/webhooks/tenants/abc/xendit"),
    ).toBe("https://api.bakery.id/api/v1/webhooks/tenants/abc/xendit");
    expect(
      buildFullWebhookUrl("https://api.bakery.id", "/api/v1/webhooks/tenants/abc/midtrans"),
    ).toBe("https://api.bakery.id/api/v1/webhooks/tenants/abc/midtrans");
    expect(buildFullWebhookUrl("", "/api/v1/webhooks/tenants/abc/xendit")).toBe(
      "/api/v1/webhooks/tenants/abc/xendit",
    );
  });

  it("mirrors craftelist-core gross-up fee rounding vectors exactly", () => {
    expect(
      previewGrossUpFee(500000, { fee_mode: "PERCENT", flat_fee_amount: "0", percent_fee_rate: "0.7", include_ppn: false }, 11),
    ).toBe(3525);
    expect(
      previewGrossUpFee(500000, { fee_mode: "PERCENT", flat_fee_amount: "0", percent_fee_rate: "2.0", include_ppn: true }, 11),
    ).toBe(11353);
    expect(
      previewGrossUpFee(500000, { fee_mode: "FLAT", flat_fee_amount: "4000", percent_fee_rate: "0", include_ppn: true }, 11),
    ).toBe(4440);
    expect(
      previewGrossUpFee(500000, { fee_mode: "MIXED", flat_fee_amount: "2000", percent_fee_rate: "2.9", include_ppn: true }, 11),
    ).toBe(18925);
  });

  it("validates sandbox vs production key prefixes strictly", () => {
    expect(checkKeyPrefixWarning("MIDTRANS", "SANDBOX", "client_key", "Mid-client-abc")).not.toBeNull();
    expect(checkKeyPrefixWarning("MIDTRANS", "SANDBOX", "client_key", "SB-Mid-client-abc")).toBeNull();
    expect(checkKeyPrefixWarning("MIDTRANS", "PRODUCTION", "api_key", "SB-Mid-server-abc")).not.toBeNull();
    expect(checkKeyPrefixWarning("XENDIT", "PRODUCTION", "api_key", "xnd_development_abc")).not.toBeNull();
    expect(checkKeyPrefixWarning("XENDIT", "PRODUCTION", "api_key", "xnd_production_abc")).toBeNull();
  });
});
