"use client";

import type { ReactNode } from "react";
import { BarChart3, Download } from "@craftelist/ui/primitives";
import { ArchiveReadOnlyBanner } from "@/components/ArchiveReadOnlyBanner";
import { EntitlementLockedCard } from "@/components/EntitlementLockedCard";
import { ModuleSubNav, type ModuleSubNavItem } from "@/components/ModuleSubNav";
import { useEntitlements } from "@/hooks/useEntitlements";

const REPORT_TABS: readonly ModuleSubNavItem[] = [
  {
    href: "/reports/pnl",
    label: "Laba Rugi",
    hint: "Direct COGS & profit",
    Icon: BarChart3,
  },
  {
    href: "/reports/exports",
    label: "Pusat Ekspor",
    hint: "CSV round-trip & laporan",
    Icon: Download,
  },
];

export function ReportsPageShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { getModule, isLoading, isArchivedReadOnly, isVisible } = useEntitlements();
  const ent = getModule("reporting");
  const archived = isArchivedReadOnly("reporting", "LITE");
  const locked = !isLoading && Boolean(ent) && !isVisible("reporting");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">{title}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p>
        </div>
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
          requiredTier="LITE"
          activeTier={ent?.active_tier ?? "OFF"}
        />
      ) : (
        children
      )}
    </div>
  );
}
