"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import type { MasterRefItem } from "@/lib/f3-api";
import { getMaterialShortages } from "@/lib/f4-api";

export function ShortageBoardTab({ auth }: { auth: TenantAuthOptions }) {
  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10);
  const [outletId, setOutletId] = useState("");
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(nextWeek);

  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/outlets?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const activeOutlet = outletId || outletsQ.data?.data[0]?.id || "";
  const shortageQ = useQuery({
    queryKey: ["tenant", "material-shortages", auth.tenantId, activeOutlet, dateFrom, dateTo],
    queryFn: () => getMaterialShortages(auth, activeOutlet, dateFrom, dateTo),
    enabled: Boolean(auth.token && auth.tenantId && activeOutlet && dateFrom && dateTo),
  });

  return (
    <div className="space-y-4">
      <SurfaceCard>
        <div className="grid gap-3 md:grid-cols-3">
          <select value={activeOutlet} onChange={(e) => setOutletId(e.target.value)} aria-label="Pilih outlet" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
            {(outletsQ.data?.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="Tanggal mulai" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="Tanggal akhir" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
        </div>
      </SurfaceCard>

      {shortageQ.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {shortageQ.isError ? <ErrorState message={shortageQ.error.message} onRetry={() => void shortageQ.refetch()} /> : null}
      {!shortageQ.isLoading && !shortageQ.isError && (shortageQ.data?.data.items.length ?? 0) === 0 ? (
        <EmptyState title="Tidak ada kekurangan bahan PO" description="Belum ada pesanan Pre-Order CONFIRMED/PENDING dalam rentang tanggal ini." />
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {(shortageQ.data?.data.items ?? []).map((it) => (
          <SurfaceCard key={it.inventory_item_id}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{it.item_name}</p>
              <StatusBadge label={it.status} tone={it.status === "CUKUP" ? "success" : "danger"} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1 text-xs">
              <span>Confirmed: <strong>{it.confirmed_demand_qty}</strong></span>
              <span>Potensial: {it.potential_demand_qty}</span>
              <span>Stok Layak: {it.eligible_stock_qty}</span>
              <span>Kurang: <strong>{it.shortage_qty}</strong></span>
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
