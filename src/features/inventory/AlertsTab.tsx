"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getInventoryAlerts } from "@/lib/f4-api";

export function AlertsTab({ auth }: { auth: TenantAuthOptions }) {
  const alertsQ = useQuery({
    queryKey: ["tenant", "inventory-alerts", auth.tenantId],
    queryFn: () => getInventoryAlerts(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Panel In-App Alerts (6 Kategori, Cache Redis 45s)</h2>
          {alertsQ.data?.data.generated_at ? (
            <p className="text-xs text-[var(--text-muted)]">Diperbarui: {alertsQ.data.data.generated_at}</p>
          ) : null}
        </div>
        <ActionButton variant="secondary" onClick={() => void alertsQ.refetch()}>
          Muat Ulang
        </ActionButton>
      </div>

      {alertsQ.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {alertsQ.isError ? <ErrorState message={alertsQ.error.message} onRetry={() => void alertsQ.refetch()} /> : null}
      {!alertsQ.isLoading && !alertsQ.isError && (alertsQ.data?.data.alerts.length ?? 0) === 0 ? (
        <EmptyState title="Semua aman!" description="Tidak ada peringatan stok menipis, kedaluwarsa, shortage PO, konflik offline, atau margin erosi." />
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {(alertsQ.data?.data.alerts ?? []).map((a, idx) => (
          <SurfaceCard key={`${a.category}-${a.entity_id}-${idx}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-sm">{a.title}</p>
              <StatusBadge
                label={a.severity}
                tone={a.severity === "CRITICAL" ? "danger" : a.severity === "WARN" ? "warning" : "info"}
              />
            </div>
            <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">{a.category}</p>
            <p className="mt-1 text-xs">{a.message}</p>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
