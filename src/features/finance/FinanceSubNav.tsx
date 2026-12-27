"use client";

import type { ReactNode } from "react";
import { ReceiptText, TrendingUp, Wallet } from "@craftelist/ui/primitives";
import { ArchiveReadOnlyBanner } from "@/components/ArchiveReadOnlyBanner";
import { EntitlementLockedCard } from "@/components/EntitlementLockedCard";
import { ModuleSubNav, type ModuleSubNavItem } from "@/components/ModuleSubNav";
import { useEntitlements } from "@/hooks/useEntitlements";

const FINANCE_TABS: readonly ModuleSubNavItem[] = [
  {
    href: "/finance/ledger",
    label: "Buku Kas",
    hint: "Kas bisnis & pribadi",
    Icon: Wallet,
  },
  {
    href: "/finance/payables-ar",
    label: "Utang & Piutang",
    hint: "Tagihan supplier TEMPO",
    Icon: ReceiptText,
  },
  {
    href: "/finance/capex",
    label: "CapEx & ROI",
    hint: "Investasi aset & payback",
    Icon: TrendingUp,
  },
];

export function FinancePageShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { getModule, isLoading, isArchivedReadOnly, isVisible } = useEntitlements();
  const ent = getModule("finance");
  const archived = isArchivedReadOnly("finance", "LITE");
  const locked = !isLoading && Boolean(ent) && !isVisible("finance");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">{title}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p>
        </div>
      </div>

      <ModuleSubNav items={FINANCE_TABS} ariaLabel="Navigasi Keuangan" />

      {archived && ent ? (
        <ArchiveReadOnlyBanner
          moduleName={ent.module_name}
          archivedTiers={ent.archived_tiers}
          activeTier={ent.active_tier}
        />
      ) : null}

      {locked ? (
        <EntitlementLockedCard
          moduleName={ent?.module_name ?? "Keuangan & Akuntansi"}
          requiredTier="LITE"
          activeTier={ent?.active_tier ?? "OFF"}
        />
      ) : (
        children
      )}
    </div>
  );
}
