"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Calendar, ErrorState, SkeletonBlock, StatusBadge, SurfaceCard, Truck } from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import type { TenantAuthOptions } from "@/lib/api-client";
import { formatIndoDateShort } from "@/lib/date-utils";
import { listOrders } from "@/lib/f5-api";
import { getOrderStatusLabel, isPoOverdue } from "./production-utils";

export function UpcomingPoScheduleStrip({ auth }: { auth: TenantAuthOptions }) {
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const { timeZone, todayIso } = useTenantTimezone(auth);

  const poQuery = useQuery({
    queryKey: ["tenant", "production-po-schedule", auth.tenantId, activeOutletId ?? "all"],
    queryFn: () =>
      listOrders(auth, {
        orderType: "PRE_ORDER",
        outletId: outletIdParam,
        perPage: 100,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  if (poQuery.isLoading) {
    return (
      <SurfaceCard className="p-4">
        <SkeletonBlock className="h-16 w-full rounded-xl" />
      </SurfaceCard>
    );
  }

  if (poQuery.isError) {
    return (
      <ErrorState
        message={`Gagal memuat jadwal Pre-Order: ${poQuery.error.message}`}
        onRetry={() => void poQuery.refetch()}
      />
    );
  }

  const active = (poQuery.data?.data ?? [])
    .filter((o) => ["CONFIRMED", "IN_PRODUCTION", "READY", "AWAITING_VERIFICATION"].includes(o.status))
    .sort((a, b) => {
      const ak = a.production_start_date ?? a.pickup_date ?? "9999-99-99";
      const bk = b.production_start_date ?? b.pickup_date ?? "9999-99-99";
      return ak.localeCompare(bk);
    })
    .slice(0, 6);

  if (active.length === 0) return null;

  return (
    <SurfaceCard className="space-y-2.5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
          <Calendar className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          Jadwal Pengerjaan Pre-Order Terdekat ({active.length})
        </div>
        <Link href="/orders?order_type=PRE_ORDER" className="text-xs font-semibold text-[var(--primary)] hover:underline">
          Lihat Semua Pre-Order →
        </Link>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {active.map((o) => {
          const overdue = isPoOverdue(o.pickup_date, todayIso) && o.status !== "READY";
          const tone =
            o.status === "READY"
              ? "success"
              : o.status === "IN_PRODUCTION"
                ? "info"
                : o.status === "CONFIRMED"
                  ? "neutral"
                  : "warning";
          return (
            <Link
              key={o.id}
              href={`/orders/${o.id}`}
              className={`flex flex-col justify-between gap-1.5 rounded-xl border p-3 text-xs transition hover:border-[var(--primary)] ${
                overdue
                  ? "border-[var(--danger)]/45 bg-[var(--danger-bg)]/20"
                  : "border-[var(--border)] bg-[var(--surface-elevated)]/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[var(--primary)]">{o.order_no}</span>
                <div className="flex items-center gap-1">
                  {overdue ? <StatusBadge label="Terlambat" tone="danger" dot /> : null}
                  <StatusBadge label={getOrderStatusLabel(o.status)} tone={tone} />
                </div>
              </div>
              <div className="space-y-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                <div>
                  Mulai:{" "}
                  <strong className="font-mono text-[var(--text)]">
                    {o.production_start_date ? formatIndoDateShort(o.production_start_date) : o.pickup_date ? formatIndoDateShort(o.pickup_date) : "—"}
                  </strong>
                </div>
                <div>
                  Ambil / Saji:{" "}
                  <strong className="font-mono text-[var(--text)]">
                    {o.serving_at
                      ? new Date(o.serving_at).toLocaleString("id-ID", {
                          timeZone,
                          dateStyle: "short",
                          timeStyle: "short",
                        })
                      : o.pickup_date
                        ? formatIndoDateShort(o.pickup_date)
                        : "—"}
                  </strong>
                </div>
                {o.courier_name ? (
                  <div className="flex items-center gap-1 text-[var(--primary)]">
                    <Truck className="h-3 w-3" aria-hidden="true" /> {o.courier_name}
                  </div>
                ) : null}
              </div>
            </Link>
          );
        })}
      </div>
    </SurfaceCard>
  );
}
