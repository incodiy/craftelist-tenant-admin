"use client";

import { useQuery } from "@tanstack/react-query";
import { ErrorState, SkeletonBlock, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getItemPriceIntelligence } from "@/lib/product-studio-api";
import { formatRp } from "@/features/plans/plan-helpers";

export function ItemPriceIntelCard({
  itemId,
  auth,
}: {
  itemId: string;
  auth: TenantAuthOptions;
}) {
  const intelQ = useQuery({
    queryKey: ["tenant", "price-intel", auth.tenantId, itemId],
    queryFn: () => getItemPriceIntelligence(auth, itemId, 180),
    enabled: Boolean(auth.token && auth.tenantId && itemId),
  });

  if (intelQ.isLoading) return <SkeletonBlock className="h-28 w-full rounded-2xl" />;
  if (intelQ.isError) return <ErrorState message={intelQ.error.message} onRetry={() => void intelQ.refetch()} />;
  const d = intelQ.data?.data;
  if (!d) return null;

  return (
    <SurfaceCard className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[var(--text)]">Intelijen Harga 3-Lapis</h2>
        <StatusBadge label={`PO ${d.po_history.lookback_days} hr`} tone="info" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/35 p-3 text-xs">
          <p className="text-[var(--text-muted)]">Referensi</p>
          <p className="mt-1 font-mono font-bold tabular-nums">{formatRp(d.reference_unit_cost)}/{d.base_unit_code}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/35 p-3 text-xs">
          <p className="text-[var(--text-muted)]">Histori PO ({d.po_history.po_sample_count}×)</p>
          <p className="mt-1 font-mono font-bold tabular-nums">
            {d.po_history.latest_po_unit_cost ? formatRp(d.po_history.latest_po_unit_cost) : "Belum ada PO"}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/35 p-3 text-xs">
          <p className="text-[var(--text-muted)]">Penawaran Supplier</p>
          <p className="mt-1 font-mono font-bold tabular-nums">{d.supplier_quotes.length} quote</p>
        </div>
      </div>
    </SurfaceCard>
  );
}
