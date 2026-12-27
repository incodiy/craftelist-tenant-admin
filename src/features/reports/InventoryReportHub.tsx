"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  EmptyState,
  ErrorState,
  RowActions,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { LotDetailDrawer } from "@/features/inventory/LotDetailDrawer";
import { ReportsPageShell } from "./ReportsSubNav";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useTenantContextStore } from "@/stores/tenant-context";
import { fetchInventoryReport, type InventoryExpiringLotDto } from "@/lib/reports-hub-api";

type LotRow = InventoryExpiringLotDto & Record<string, unknown>;

function fmtIdr(raw: string): string {
  const n = Number(raw);
  return `Rp ${Number.isFinite(n) ? n.toLocaleString("id-ID", { maximumFractionDigits: 0 }) : "0"}`;
}

export function InventoryReportHub() {
  const { accessToken, activeTenantId } = useTenantContextStore();
  const { activeOutletId } = useActiveOutlet();
  const [viewLotId, setViewLotId] = useState<string | null>(null);
  const auth = useMemo(() => ({ token: accessToken, tenantId: activeTenantId }), [accessToken, activeTenantId]);

  const q = useQuery({
    queryKey: ["report-inventory", activeTenantId, activeOutletId],
    queryFn: () => fetchInventoryReport(auth, activeOutletId),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const rows: LotRow[] = useMemo(
    () => (q.data?.data.lots_attention ?? []).map((l) => ({ ...l })),
    [q.data?.data.lots_attention],
  );

  const columns: CraftTableProps<LotRow>["columns"] = useMemo(
    () => [
      { key: "lot_code", label_id: "Kode Lot", label_en: "Lot", sortable: true, render: (v: unknown) => <span className="font-mono text-xs font-semibold tabular-nums">{String(v ?? "")}</span> },
      { key: "item_name", label_id: "Bahan / Produk", label_en: "Item", sortable: true },
      { key: "outlet_code", label_id: "Outlet", label_en: "Outlet", sortable: true, render: (v: unknown) => <span className="font-mono text-xs">{String(v ?? "")}</span> },
      { key: "expiry_date", label_id: "Kedaluwarsa", label_en: "Expiry", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{String(v ?? "—")}</span> },
      { key: "qty_remaining", label_id: "Sisa Qty", label_en: "Qty", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{String(v ?? "0")}</span> },
      { key: "remaining_value", label_id: "Nilai Sisa", label_en: "Value", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{fmtIdr(String(v ?? "0"))}</span> },
      {
        key: "status_tag",
        label_id: "Status",
        label_en: "Status",
        sortable: true,
        render: (v: unknown) => {
          const s = String(v ?? "");
          const tone = s === "EXPIRED" ? "danger" : s === "EXPIRING_SOON" ? "warning" : "success";
          const lbl = s === "EXPIRED" ? "Kedaluwarsa" : s === "EXPIRING_SOON" ? "H-7" : "Sehat";
          return <StatusBadge label={lbl} tone={tone} dot />;
        },
      },
    ],
    [],
  );

  const d = q.data?.data;

  return (
    <ReportsPageShell
      title="Stok & Waste FEFO"
      subtitle="Pantauan nilai lot FEFO aktif, peringatan H-7/kedaluwarsa, dan akumulasi write-off dari database aktual."
    >
      {q.isLoading ? (
        <SkeletonBlock className="h-44 w-full" />
      ) : q.isError ? (
        <ErrorState
          message={q.error instanceof Error ? q.error.message : "Gagal memuat laporan stok & waste."}
          onRetry={() => void q.refetch()}
        />
      ) : d ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Lot Aktif</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{d.active_lots_count}</p></SurfaceCard>
            <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Nilai Persediaan</p><p className="mt-1 font-mono text-xl font-bold tabular-nums">{fmtIdr(d.total_stock_value)}</p></SurfaceCard>
            <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Segera Expired (H-7)</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--warning-fg)]">{d.expiring_soon_count}</p></SurfaceCard>
            <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Pending Write-Off</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--danger-fg)]">{d.expired_pending_count}</p></SurfaceCard>
            <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Akumulasi Waste</p><p className="mt-1 font-mono text-xl font-bold tabular-nums">{fmtIdr(d.waste_writeoff_total)}</p></SurfaceCard>
          </div>

          <SurfaceCard className="space-y-3 p-4">
            <h2 className="text-sm font-bold">Urutan Lot FEFO Prioritas</h2>
            {rows.length === 0 ? (
              <EmptyState title="Belum ada lot aktif" description="Catat pembelian PO atau stok awal untuk memantau saldo FEFO." />
            ) : (
              <CraftTable<LotRow>
                tableId="tenant-report-inventory-lots"
                tier="enterprise"
                language="id"
                data={rows}
                columns={columns}
                searchPlaceholder="Cari kode lot atau bahan..."
                emptyMessage="Belum ada lot aktif."
                enableAuditDrawer={false}
                actions={(row) => (
                  <RowActions onView={() => setViewLotId(row.lot_id)} viewLabel={`Detail lot ${row.lot_code}`} />
                )}
                onRefresh={() => void q.refetch()}
              />
            )}
          </SurfaceCard>
          <LotDetailDrawer auth={auth} lotId={viewLotId} onClose={() => setViewLotId(null)} />
        </div>
      ) : null}
    </ReportsPageShell>
  );
}
