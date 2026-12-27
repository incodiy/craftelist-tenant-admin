"use client";

import type { ReactNode } from "react";
import { Layers, ReceiptText, ShieldCheck, TrendingUp, Wallet } from "@craftelist/ui/primitives";
import { ArchiveReadOnlyBanner } from "@/components/ArchiveReadOnlyBanner";
import { EntitlementLockedCard } from "@/components/EntitlementLockedCard";
import { ModuleSubNav, type ModuleSubNavItem } from "@/components/ModuleSubNav";
import { PageHeader } from "@/components/PageHeader";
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
    <section className="space-y-5">
      <PageHeader title={title} subtitle={subtitle} actions={action} />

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
    </section>
  );
}
