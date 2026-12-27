"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Calendar, StatusBadge, SurfaceCard, Truck } from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listOrders } from "@/lib/f5-api";

export function UpcomingPoScheduleStrip({ auth }: { auth: TenantAuthOptions }) {
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const poQuery = useQuery({
    queryKey: ["tenant", "production-po-schedule", auth.tenantId, activeOutletId ?? "all"],
    queryFn: () => listOrders(auth, { orderType: "PRE_ORDER", outletId: outletIdParam, perPage: 20 }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const active = (poQuery.data?.data ?? [])
    .filter((o) => ["CONFIRMED", "IN_PRODUCTION", "READY", "AWAITING_VERIFICATION"].includes(o.status))
    .sort((a, b) => {
      const ak = a.production_start_date ?? a.pickup_date ?? "9999-99-99";
      const bk = b.production_start_date ?? b.pickup_date ?? "9999-99-99";
      return ak.localeCompare(bk);
    })
    .slice(0, 6);

  if (poQuery.isLoading || poQuery.isError || active.length === 0) return null;

  return (
    <SurfaceCard className="space-y-2.5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
          <Calendar className="h-4 w-4 text-[var(--primary)]" />
          Jadwal Pengerjaan Pre-Order Terdekat
        </div>
        <Link href="/orders" className="text-xs font-semibold text-[var(--primary)] hover:underline">
          Lihat Semua Pesanan →
        </Link>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {active.map((o) => (
          <Link
            key={o.id}
            href={`/orders/${o.id}`}
            className="flex flex-col justify-between gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs transition hover:border-[var(--primary)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-[var(--primary)]">{o.order_no}</span>
              <StatusBadge
                label={o.status === "READY" ? "Siap" : o.status === "IN_PRODUCTION" ? "Produksi" : "Menunggu"}
                tone={o.status === "READY" ? "success" : o.status === "IN_PRODUCTION" ? "info" : "warning"}
              />
            </div>
            <div className="space-y-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
              <div>
                Start: <strong className="font-mono text-[var(--text)]">{o.production_start_date ?? o.pickup_date ?? "—"}</strong>
              </div>
              <div>
                Saji:{" "}
                <strong className="font-mono text-[var(--text)]">
                  {o.serving_at
                    ? new Date(o.serving_at).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })
                    : o.pickup_date ?? "—"}
                </strong>
              </div>
              {o.courier_name ? (
                <div className="flex items-center gap-1 text-[var(--primary)]">
                  <Truck className="h-3 w-3" /> {o.courier_name}
                </div>
              ) : null}
            </div>
          </Link>
        ))}
      </div>
    </SurfaceCard>
  );
}
