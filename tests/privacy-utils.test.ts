import { describe, expect, it } from "vitest";
import {
  canCancelPrivacyRequest,
  canDownloadPrivacyExport,
  formatShortTicketId,
  getControllerScopeLabel,
  getRequestStatusMeta,
  getRequestTypeLabel,
  getSourceChannelLabel,
} from "../src/features/settings/privacy-config";

describe("privacy-config helpers", () => {
  it("maps UU PDP enums to clear Indonesian labels", () => {
    expect(getRequestTypeLabel("EXPORT")).toBe("Ekspor Data Pribadi");
    expect(getRequestTypeLabel("DELETION")).toBe("Hapus / Anonimisasi Akun");
    expect(getRequestStatusMeta("PENDING").tone).toBe("warning");
    expect(getRequestStatusMeta("COMPLETED").tone).toBe("success");
    expect(getRequestStatusMeta("REJECTED").label).toBe("Dibatalkan");
    expect(getSourceChannelLabel("MOBILE_APP")).toBe("Aplikasi Mobile");
    expect(getControllerScopeLabel("PLATFORM")).toContain("Platform");
  });

  it("enforces cancel & download state guards", () => {
    expect(canCancelPrivacyRequest("PENDING")).toBe(true);
    expect(canCancelPrivacyRequest("PROCESSING")).toBe(false);
    expect(canCancelPrivacyRequest("COMPLETED")).toBe(false);
    expect(canCancelPrivacyRequest("REJECTED")).toBe(false);

    expect(canDownloadPrivacyExport("EXPORT", "PENDING")).toBe(true);
    expect(canDownloadPrivacyExport("EXPORT", "COMPLETED")).toBe(true);
    expect(canDownloadPrivacyExport("EXPORT", "REJECTED")).toBe(false);
    expect(canDownloadPrivacyExport("DELETION", "PENDING")).toBe(false);
  });

  it("formats ticket IDs concisely", () => {
    expect(formatShortTicketId("01a2b096-df6b-731b-815b-6ab7c5ca448f")).toBe("01a2b096...448f");
    expect(formatShortTicketId("short")).toBe("short");
  });
});
