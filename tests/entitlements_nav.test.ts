import { describe, expect, it } from "vitest";
import { filterNavGroups, NAV_GROUPS } from "../src/components/tenant-nav";
import {
  isModuleArchivedReadOnly,
  isModuleVisible,
  type ResolvedTenantEntitlement,
} from "../src/lib/entitlements-api";

function makeEnt(
  module_code: string,
  active_tier: "OFF" | "LITE" | "FULL",
  archived_tiers: Array<"LITE" | "FULL"> = [],
): ResolvedTenantEntitlement {
  return {
    module_code,
    module_name: module_code,
    description: "",
    allowed_tiers: ["OFF", "LITE", "FULL"],
    plan_tier: active_tier,
    active_tier,
    archived_tiers,
    config: {},
    override_active: false,
    override_reason: null,
    override_expires_at: null,
  };
}

describe("Wave A2 dynamic navigation & entitlements", () => {
  it("keeps 9 domain-driven parent groups in NAV_GROUPS (ADR-023)", () => {
    expect(NAV_GROUPS.map((g) => g.title)).toEqual([
      "Ringkasan",
      "Penjualan & POS",
      "Produk & Resep",
      "Stok & Produksi",
      "SDM & Karyawan",
      "Keuangan",
      "Laporan & Analitik",
      "Cabang & Data",
      "Pengaturan",
    ]);
  });

  it("hides OFF modules without history and keeps archived downgraded modules read-only visible", () => {
    const ents = [makeEnt("finance", "OFF", []), makeEnt("reporting", "OFF", ["LITE"])];
    expect(isModuleVisible(ents, "finance")).toBe(false);
    expect(isModuleVisible(ents, "reporting")).toBe(true);
    expect(isModuleArchivedReadOnly(ents, "reporting", "LITE")).toBe(true);

    const ownerGroups = filterNavGroups(NAV_GROUPS, ents, "OWNER");
    expect(ownerGroups.some((g) => g.title === "Keuangan")).toBe(false);
    const reports = ownerGroups.find((g) => g.title === "Laporan & Analitik");
    expect(reports?.archivedReadOnly).toBe(true);
    expect(reports?.items.every((i) => i.archivedReadOnly === true)).toBe(true);
  });

  it("enforces role visibility (FINANCE_ADMIN sees Keuangan & Reporting Hub, NOT SDM)", () => {
    const ents = [
      makeEnt("finance", "FULL"),
      makeEnt("reporting", "FULL"),
      makeEnt("hr", "FULL"),
    ];
    const finGroups = filterNavGroups(NAV_GROUPS, ents, "FINANCE_ADMIN");
    expect(finGroups.some((g) => g.title === "Keuangan")).toBe(true);
    expect(finGroups.some((g) => g.title === "SDM & Karyawan")).toBe(false);
    expect(finGroups.find((g) => g.title === "Laporan & Analitik")?.items.map((i) => i.href)).toEqual([
      "/reports/pnl",
      "/reports/sales",
      "/reports/inventory",
      "/reports/exports",
    ]);

    const ownerGroups = filterNavGroups(NAV_GROUPS, ents, "OWNER");
    const repGroup = ownerGroups.find((g) => g.title === "Laporan & Analitik");
    expect(repGroup?.items.map((i) => i.href)).toEqual([
      "/reports/pnl",
      "/reports/sales",
      "/reports/inventory",
      "/reports/hr",
      "/reports/exports",
    ]);
    const finGroup = ownerGroups.find((g) => g.title === "Keuangan");
    // Wave D GL & reconciliation routes are live when finance is FULL
    expect(finGroup?.items.map((i) => i.href)).toEqual([
      "/finance/ledger",
      "/finance/payables-ar",
      "/finance/capex",
      "/finance/gl",
      "/finance/reconciliation",
    ]);
    // Wave B & C HR FULL routes are live
    const hrGroup = ownerGroups.find((g) => g.title === "SDM & Karyawan");
    expect(hrGroup?.items.map((i) => i.href)).toEqual([
      "/hr/employees",
      "/hr/attendance",
      "/hr/leaves",
      "/hr/payroll",
    ]);
  });

  it("hides FULL-only HR tabs when hr module is LITE without FULL archive", () => {
    const ents = [makeEnt("hr", "LITE", [])];
    const hrGroup = filterNavGroups(NAV_GROUPS, ents, "OWNER").find((g) => g.title === "SDM & Karyawan");
    expect(hrGroup?.items.map((i) => i.href)).toEqual([
      "/hr/employees",
      "/hr/attendance",
    ]);
  });

  it("hides SDM & Karyawan completely when hr module is OFF without historical data", () => {
    const ents = [makeEnt("hr", "OFF", []), makeEnt("finance", "LITE")];
    const ownerGroups = filterNavGroups(NAV_GROUPS, ents, "OWNER");
    expect(ownerGroups.some((g) => g.title === "SDM & Karyawan")).toBe(false);
  });
});
