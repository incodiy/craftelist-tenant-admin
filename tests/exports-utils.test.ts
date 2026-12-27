import { describe, expect, it } from "vitest";
import {
  availableReportTypesForRole,
  defaultMonthRange,
  labelExportStatus,
  labelReportType,
  REPORT_TYPE_LIST,
  toneForExportStatus,
  validateReportDateRange,
} from "../src/features/import/exports-config";

describe("exports-config helpers", () => {
  it("exposes all 8 Wave E PRD-F-26 reports with RBAC and tier gating", () => {
    expect(REPORT_TYPE_LIST).toHaveLength(8);
    expect(availableReportTypesForRole("OWNER", true)).toHaveLength(8);
    expect(availableReportTypesForRole("OWNER", false)).toHaveLength(5);
    const adminList = availableReportTypesForRole("ADMIN_OUTLET", true);
    expect(adminList).toHaveLength(3);
    expect(adminList.some((r) => r.value === "PROFIT_AND_LOSS")).toBe(false);
    expect(adminList.some((r) => r.value === "BATCH_HPP")).toBe(false);
    expect(availableReportTypesForRole("HR_ADMIN", true).some((r) => r.value === "HR_ATTENDANCE_PAYROLL")).toBe(true);
    expect(availableReportTypesForRole("FINANCE_ADMIN", true).some((r) => r.value === "GL_TRIAL_BALANCE")).toBe(true);
    expect(labelReportType("PROFIT_AND_LOSS")).toBe("Laba Rugi (Dual-Costing)");
  });

  it("maps export statuses to Indonesian labels and tones", () => {
    expect(labelExportStatus("COMPLETED")).toBe("Siap Diunduh");
    expect(labelExportStatus("QUEUED")).toBe("Dalam Antrean");
    expect(labelExportStatus("FAILED")).toBe("Gagal");
    expect(toneForExportStatus("COMPLETED")).toBe("success");
    expect(toneForExportStatus("FAILED")).toBe("danger");
    expect(toneForExportStatus("PROCESSING")).toBe("warning");
  });

  it("validates report date ranges and builds default month range", () => {
    expect(validateReportDateRange("2026-12-01", "2026-12-26")).toBeNull();
    expect(validateReportDateRange("2026-12-26", "2026-12-01")).toMatch(/tidak boleh lebih awal/);
    expect(validateReportDateRange("2026-01-01", "2027-02-01", true)).toMatch(/366 hari/);
    expect(validateReportDateRange("2026-01-01", "2026-06-01", false)).toMatch(/90 hari/);
    expect(validateReportDateRange("", "2026-12-01")).toMatch(/wajib diisi/);
    const rng = defaultMonthRange(new Date("2026-12-26T09:00:00Z"));
    expect(rng.dateFrom).toBe("2026-12-01");
    expect(rng.dateTo).toBe("2026-12-26");
  });
});
