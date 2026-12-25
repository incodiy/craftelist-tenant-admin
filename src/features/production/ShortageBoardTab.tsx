"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  CraftDateInput,
  CraftSelect,
  ErrorState,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import { addDaysToIsoDate, getLocalTodayIso } from "@/lib/date-utils";
import type { MasterRefItem } from "@/lib/f3-api";
import { getMaterialShortages, type MaterialShortageDto } from "@/lib/f4-api";

type ShortageRow = MaterialShortageDto["items"][number] & Record<string, unknown>;

export function ShortageBoardTab({ auth }: { auth: TenantAuthOptions }) {
  const today = getLocalTodayIso();
  const nextWeek = addDaysToIsoDate(today, 7);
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

  const items = shortageQ.data?.data.items ?? [];
  const shortCount = items.filter((i) => i.status !== "CUKUP").length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total Bahan Dipantau" value={items.length} tone="neutral" loading={shortageQ.isLoading} />
        <StatCard label="Stok Cukup" value={items.length - shortCount} tone="success" loading={shortageQ.isLoading} />
        <StatCard
          label="Perlu Belanja / Kurang"
          value={shortCount}
          tone={shortCount > 0 ? "danger" : "success"}
          pulse={shortCount > 0}
          loading={shortageQ.isLoading}
        />
      </div>

      <SurfaceCard>
        <div className="grid gap-3 md:grid-cols-3 md:items-end">
          <CraftSelect
            id="shortage-outlet"
            label="Pilih Outlet"
            value={activeOutlet}
            onChange={setOutletId}
            options={(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
          />
          <div className="space-y-1.5">
            <label htmlFor="shortage-from" className="block text-xs font-semibold text-[var(--text)]">Dari Tanggal</label>
            <CraftDateInput id="shortage-from" ariaLabel="Dari Tanggal" value={dateFrom} max={dateTo} allowClear={false} onChange={setDateFrom} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="shortage-to" className="block text-xs font-semibold text-[var(--text)]">Sampai Tanggal</label>
            <CraftDateInput id="shortage-to" ariaLabel="Sampai Tanggal" value={dateTo} min={dateFrom} allowClear={false} onChange={setDateTo} />
          </div>
        </div>
      </SurfaceCard>

      {shortageQ.isError ? <ErrorState message={shortageQ.error.message} onRetry={() => void shortageQ.refetch()} /> : null}

      <CraftTable<ShortageRow>
        tableId="tenant-shortage-board"
        tier="enterprise"
        language="id"
        data={items as ShortageRow[]}
        isLoading={shortageQ.isLoading}
        searchPlaceholder="Cari nama bahan..."
        emptyMessage="Tidak ada kekurangan bahan PO pada rentang tanggal ini."
        enableExport
        exportFilename="craftelist-shortage-board"
        onRefresh={() => void shortageQ.refetch()}
        columns={[
          {
            key: "item_name",
            label_id: "Bahan",
            label_en: "Material",
            sortable: true,
            render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span>,
          },
          {
            key: "status",
            label_id: "Status",
            label_en: "Status",
            sortable: true,
            render: (v) => (
              <StatusBadge
                label={v === "CUKUP" ? "Cukup" : "Kurang"}
                tone={v === "CUKUP" ? "success" : "danger"}
                dot
              />
            ),
          },
          {
            key: "confirmed_demand_qty",
            label_id: "Kebutuhan Pasti",
            label_en: "Confirmed",
            align: "right",
            render: (v) => <span className="font-mono text-xs font-semibold tabular-nums">{String(v ?? "0")}</span>,
          },
          {
            key: "eligible_stock_qty",
            label_id: "Stok Layak",
            label_en: "Stock",
            align: "right",
            render: (v) => <span className="font-mono text-xs tabular-nums">{String(v ?? "0")}</span>,
          },
          {
            key: "shortage_qty",
            label_id: "Kurang",
            label_en: "Shortage",
            align: "right",
            render: (v) => (
              <span className={`font-mono text-xs font-bold tabular-nums ${Number(v ?? 0) > 0 ? "text-[var(--danger-fg)]" : "text-[var(--text-muted)]"}`}>
                {String(v ?? "0")}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}
