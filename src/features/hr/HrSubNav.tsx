"use client";

import type { ReactNode } from "react";
import { Calendar, Clock, Users, Wallet } from "@craftelist/ui/primitives";
import { ArchiveReadOnlyBanner } from "@/components/ArchiveReadOnlyBanner";
import { EntitlementLockedCard } from "@/components/EntitlementLockedCard";
import { ModuleSubNav, type ModuleSubNavItem } from "@/components/ModuleSubNav";
import { useEntitlements } from "@/hooks/useEntitlements";

const HR_TABS: readonly ModuleSubNavItem[] = [
  {
    href: "/hr/employees",
    label: "Data Karyawan",
    hint: "Profil, PII terenkripsi & PIN",
    Icon: Users,
  },
  {
    href: "/hr/attendance",
    label: "Jadwal & Absensi",
    hint: "Roster, log & perangkat kiosk",
    Icon: Calendar,
  },
  {
    href: "/hr/leaves",
    label: "Cuti & Lembur",
    hint: "Approval cuti & lembur 1/173",
    Icon: Clock,
  },
  {
    href: "/hr/payroll",
    label: "Kasbon & Payroll",
    hint: "BPJS, PPh 21 TER & slip PDF",
    Icon: Wallet,
  },
];

export function HrPageShell({
  title,
  subtitle,
  requiredTier = "LITE",
  action,
  children,
}: {
  title: string;
  subtitle: string;
  requiredTier?: "LITE" | "FULL";
  action?: ReactNode;
  children: ReactNode;
}) {
  const { getModule, isLoading, isArchivedReadOnly, hasTier } = useEntitlements();
  const ent = getModule("hr");
  const archived = isArchivedReadOnly("hr", requiredTier);
  const allowed = hasTier("hr", requiredTier) || archived;
  const locked = !isLoading && Boolean(ent) && !allowed;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">{title}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p>
        </div>
        {!locked ? action : null}
      </div>

      <ModuleSubNav items={HR_TABS} ariaLabel="Navigasi SDM dan Karyawan" />

      {archived && ent ? (
        <ArchiveReadOnlyBanner
          moduleName={ent.module_name}
          archivedTiers={ent.archived_tiers}
          activeTier={ent.active_tier}
        />
      ) : null}

      {locked ? (
        <EntitlementLockedCard
          moduleName={ent?.module_name ?? "SDM & Karyawan"}
          requiredTier={requiredTier}
          activeTier={ent?.active_tier ?? "OFF"}
        />
      ) : (
        children
      )}
    </div>
  );
}
