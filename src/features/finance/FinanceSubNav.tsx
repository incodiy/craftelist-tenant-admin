"use client";

import type { ReactNode } from "react";
import { Layers, ReceiptText, ShieldCheck, TrendingUp, Wallet } from "@craftelist/ui/primitives";
import { ArchiveReadOnlyBanner } from "@/components/ArchiveReadOnlyBanner";
import { EntitlementLockedCard } from "@/components/EntitlementLockedCard";
import { ModuleSubNav, type ModuleSubNavItem } from "@/components/ModuleSubNav";
import { PageHeader } from "@/components/PageHeader";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useFullscreen } from "@/hooks/useFullscreen";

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
  const { isFullscreen } = useFullscreen({ nativeOnly: true });
  const ent = getModule("finance");
  const archived = isArchivedReadOnly("finance", requiredTier);
  const allowed = hasTier("finance", requiredTier) || archived;
  const locked = !isLoading && Boolean(ent) && !allowed;

  return (
    <section className={isFullscreen ? "space-y-4" : "space-y-5"}>
      {!isFullscreen ? <PageHeader title={title} subtitle={subtitle} actions={action} /> : null}

      {!isFullscreen ? <ModuleSubNav items={FINANCE_TABS} ariaLabel="Navigasi Keuangan" /> : null}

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
