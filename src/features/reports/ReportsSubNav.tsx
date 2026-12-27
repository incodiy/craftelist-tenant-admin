"use client";

import type { ReactNode } from "react";
import { BarChart3, Download, Package, TrendingUp, Users } from "@craftelist/ui/primitives";
import { ArchiveReadOnlyBanner } from "@/components/ArchiveReadOnlyBanner";
import { EntitlementLockedCard } from "@/components/EntitlementLockedCard";
import { ModuleSubNav, type ModuleSubNavItem } from "@/components/ModuleSubNav";
import { useEntitlements } from "@/hooks/useEntitlements";
import type { ModuleTier } from "@/lib/entitlements-api";

const REPORT_TABS: readonly ModuleSubNavItem[] = [
  { href: "/reports/pnl", label: "Laba Rugi", hint: "Direct COGS & profit", Icon: BarChart3 },
  { href: "/reports/sales", label: "Penjualan & SKU", hint: "Kanal & rollup harian", Icon: TrendingUp },
  { href: "/reports/inventory", label: "Stok & Waste FEFO", hint: "Lot H-7 & write-off", Icon: Package },
  { href: "/reports/hr", label: "SDM & Payroll", hint: "Absensi & lembur", Icon: Users },
  { href: "/reports/exports", label: "Pusat Ekspor", hint: "CSV / XLSX / PDF async", Icon: Download },
];

export function ReportsPageShell({
  title,
  subtitle,
  requiredTier = "LITE",
  sourceModuleCode,
  sourceModuleName,
  action,
  children,
}: {
  title: string;
  subtitle: string;
  requiredTier?: ModuleTier;
  sourceModuleCode?: string;
  sourceModuleName?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { getModule, isLoading, isArchivedReadOnly, isVisible, hasTier } = useEntitlements();
  const ent = getModule("reporting");
  const archived = isArchivedReadOnly("reporting", requiredTier);
  const locked = !isLoading && Boolean(ent) && !isVisible("reporting");

  const srcEnt = sourceModuleCode ? getModule(sourceModuleCode) : undefined;
  const srcLocked =
    Boolean(sourceModuleCode) &&
    !isLoading &&
    Boolean(srcEnt) &&
    !hasTier(sourceModuleCode!, "LITE");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">{title}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      <ModuleSubNav items={REPORT_TABS} ariaLabel="Navigasi Laporan dan Analitik" />

      {archived && ent ? (
        <ArchiveReadOnlyBanner
          moduleName={ent.module_name}
          archivedTiers={ent.archived_tiers}
          activeTier={ent.active_tier}
        />
      ) : null}

      {locked ? (
        <EntitlementLockedCard
          moduleName={ent?.module_name ?? "Laporan & Analitik"}
          requiredTier={requiredTier === "OFF" ? "LITE" : requiredTier}
          activeTier={ent?.active_tier ?? "OFF"}
        />
      ) : srcLocked ? (
        <EntitlementLockedCard
          moduleName={sourceModuleName ?? srcEnt?.module_name ?? sourceModuleCode ?? "Modul Sumber"}
          requiredTier="LITE"
          activeTier={srcEnt?.active_tier ?? "OFF"}
        />
      ) : (
        children
      )}
    </div>
  );
}
