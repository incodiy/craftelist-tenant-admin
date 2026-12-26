import { describe, expect, it } from "vitest";
import {
  buildFullWebhookUrl,
  getKycStatusMeta,
  getProviderLabel,
  validateGatewayForm,
} from "../src/features/settings/gateway-config";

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
});
