"use client";

import type { ReactNode } from "react";
import { Layers, ReceiptText, ShieldCheck, TrendingUp, Wallet } from "@craftelist/ui/primitives";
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
  {
    href: "/finance/gl",
    label: "Akuntansi GL",
    hint: "CoA, jurnal & neraca saldo",
    Icon: Layers,
  },
  {
    href: "/finance/reconciliation",
    label: "Rekonsiliasi Gateway",
    hint: "Settlement T+1/T+2 & AR B2B",
    Icon: ShieldCheck,
  },
];

export function FinancePageShell({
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
  const ent = getModule("finance");
  const archived = isArchivedReadOnly("finance", requiredTier);
  const allowed = hasTier("finance", requiredTier) || archived;
  const locked = !isLoading && Boolean(ent) && !allowed;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">{title}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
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
          requiredTier={requiredTier}
          activeTier={ent?.active_tier ?? "OFF"}
        />
      ) : (
        children
      )}
    </div>
  );
}
