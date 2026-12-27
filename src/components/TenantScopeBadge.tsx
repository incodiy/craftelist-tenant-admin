"use client";

import { useEffect } from "react";
import { InfoTooltip } from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useOutletScopeLockStore } from "@/stores/outlet-scope-lock";

/**
 * Honest indicator for tenant-wide modules (recipes, catalog items, global masters)
 * so users never mistake global brand data for single-outlet filtered data. Automatically
 * locks/disables the header GlobalOutletSwitcher while mounted without clearing saved state.
 */
export function TenantScopeBadge({
  label = "Semua Cabang (Tingkat Tenant)",
  description = "Data pada halaman ini berlaku bersama untuk seluruh cabang sehingga filter outlet di header dinonaktifkan sementara.",
}: {
  label?: string;
  description?: string;
}) {
  const { isAllOutlets, activeOutlet } = useActiveOutlet();
  const acquire = useOutletScopeLockStore((s) => s.acquire);

  useEffect(() => acquire(), [acquire]);

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
      <span>{label}</span>
      <InfoTooltip
        title="Cakupan Data Tenant"
        content={
          !isAllOutlets && activeOutlet
            ? `${description} (Pilihan tersimpan Anda: ${activeOutlet.name} — akan aktif kembali saat berpindah ke halaman per cabang.)`
            : description
        }
      />
    </span>
  );
}
