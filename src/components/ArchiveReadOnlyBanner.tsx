"use client";

import { History, StatusBadge } from "@craftelist/ui/primitives";

interface ArchiveReadOnlyBannerProps {
  moduleName: string;
  archivedTiers: readonly string[];
  activeTier: string;
}

/**
 * Displayed when a tenant downgraded a module that holds historical data (`SP-13`, `ADR-022`).
 * Historical records remain readable & exportable; mutations return 403 `ARCHIVE_READ_ONLY`.
 */
export function ArchiveReadOnlyBanner({
  moduleName,
  archivedTiers,
  activeTier,
}: ArchiveReadOnlyBannerProps) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-start gap-3 rounded-2xl border border-[var(--info)]/35 bg-[var(--surface-elevated)]/60 px-4 py-3 text-xs text-[var(--text)]"
    >
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)]/12 text-[var(--primary)]">
        <History className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="font-bold">Mode Arsip Read-Only — {moduleName}</strong>
          <StatusBadge label={`Aktif: ${activeTier}`} tone="info" />
          <StatusBadge label={`Arsip: ${archivedTiers.join(", ")}`} tone="neutral" />
        </div>
        <p className="text-[var(--text-muted)]">
          Data historis tier {archivedTiers.join(", ")} tetap dapat dibaca dan diekspor sepenuhnya,
          namun pembuatan atau perubahan data baru pada tier tersebut dikunci sementara.
        </p>
      </div>
    </div>
  );
}
