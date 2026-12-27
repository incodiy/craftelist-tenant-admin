"use client";

import {
  EmptyState,
  ErrorState,
  ShieldCheck,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { formatPrivacyDateTime, getControllerScopeLabel } from "./privacy-config";

export interface PrivacyConsent {
  id: string;
  tenant_id?: string | null;
  controller_scope: string;
  policy_version: string;
  consented_at: string;
}

export function PrivacyConsentsCard({
  consents,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: {
  consents: PrivacyConsent[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}) {
  return (
    <SurfaceCard className="space-y-4">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-[var(--success-fg)]" aria-hidden="true" />
        <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
          Bukti Persetujuan Privasi
        </h2>
      </div>
      {isLoading ? (
        <SkeletonBlock className="h-24 w-full rounded-xl" />
      ) : isError ? (
        <ErrorState message={errorMessage ?? "Gagal memuat bukti persetujuan."} onRetry={onRetry} />
      ) : consents.length === 0 ? (
        <EmptyState
          title="Belum ada persetujuan"
          description="Catatan persetujuan kebijakan privasi belum tersedia."
        />
      ) : (
        <div className="divide-y divide-[var(--border)]/70 rounded-xl border border-[var(--border)]">
          {consents.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-[var(--text)]">{getControllerScopeLabel(c.controller_scope)}</p>
                <p className="font-mono text-[11px] text-[var(--text-muted)]">
                  Versi Kebijakan: v{c.policy_version}
                </p>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                {formatPrivacyDateTime(c.consented_at)}
              </span>
            </div>
          ))}
        </div>
      )}
    </SurfaceCard>
  );
}
