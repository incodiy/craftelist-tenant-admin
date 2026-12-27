"use client";

import { InfoTooltip } from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";

/**
 * Honest indicator for tenant-wide modules (recipes, catalog items, promotions, global masters)
 * so users never mistake global brand data for single-outlet filtered data.
 */
export function TenantScopeBadge({
  label = "Semua Cabang (Tingkat Tenant)",
  description = "Data pada halaman ini berlaku bersama untuk seluruh cabang dan tidak difilter oleh pilihan outlet di header.",
}: {
  label?: string;
  description?: string;
}) {
  const { isAllOutlets, activeOutlet } = useActiveOutlet();

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        isAllOutlets
          ? "border-[var(--border)] bg-[var(--surface-elevated)]/60 text-[var(--text-muted)]"
          : "border-[var(--warning)]/40 bg-[var(--warning-bg)]/40 text-[var(--warning-fg)]"
      }`}
    >
      <span>{label}</span>
      <InfoTooltip
        title="Cakupan Data Tenant"
        content={
          activeOutlet
            ? `${description} (Filter header saat ini: ${activeOutlet.name}.)`
            : description
        }
      />
    </span>
  );
}
