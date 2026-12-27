"use client";

import Link from "next/link";
import { Lock, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

interface EntitlementLockedCardProps {
  moduleName: string;
  requiredTier: "LITE" | "FULL";
  activeTier?: string;
  description?: string;
}

/**
 * Honest upgrade/access card rendered when a module or tab exceeds the tenant's active
 * entitlement tier (`ADR-022`, `SP-13`) — never shows fake data or a silent blank screen.
 */
export function EntitlementLockedCard({
  moduleName,
  requiredTier,
  activeTier = "OFF",
  description,
}: EntitlementLockedCardProps) {
  return (
    <SurfaceCard className="flex flex-col items-start gap-4 border-[var(--border)] bg-[var(--surface)] p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-elevated)] text-[var(--text-muted)]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[var(--text)]">{moduleName}</h2>
            <StatusBadge label={`Tier Saat Ini: ${activeTier}`} tone="neutral" />
            <StatusBadge label={`Butuh: ${requiredTier}`} tone="info" />
          </div>
          <p className="max-w-xl text-xs text-[var(--text-muted)]">
            {description ??
              `Fitur ${moduleName} membutuhkan tier ${requiredTier}. Tingkatkan paket langganan atau hubungi admin platform untuk mengaktifkan modul ini.`}
          </p>
        </div>
      </div>
      <Link
        href="/settings/billing"
        className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
      >
        Lihat Paket &amp; Kuota
      </Link>
    </SurfaceCard>
  );
}
