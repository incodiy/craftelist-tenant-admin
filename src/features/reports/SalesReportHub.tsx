"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftDateInput,
  EmptyState,
  ErrorState,
  RowActions,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { ReportsPageShell } from "./ReportsSubNav";
import { SalesRollupDetailDrawer } from "./ReportDetailDrawers";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  fetchSalesReport,
  refreshDailyRollups,
  type SalesReportPointDto,
} from "@/lib/reports-hub-api";
import { defaultMonthRange } from "@/features/import/exports-config";

type RollupRow = SalesReportPointDto & Record<string, unknown>;

function fmtIdr(raw: string | number | null | undefined): string {
  const n = Number(raw ?? 0);
  return `Rp ${Number.isFinite(n) ? n.toLocaleString("id-ID", { maximumFractionDigits: 0 }) : "0"}`;
}

export function SalesReportHub() {
  const { accessToken, activeTenantId } = useTenantContextStore();
  const { activeOutletId } = useActiveOutlet();
  const auth = useMemo(
    () => ({ token: accessToken, tenantId: activeTenantId }),
    [accessToken, activeTenantId],
  );
  const qc = useQueryClient();
  const init = useMemo(() => defaultMonthRange(), []);
  const [dateFrom, setDateFrom] = useState(init.dateFrom);
  const [dateTo, setDateTo] = useState(init.dateTo);
  const [viewPoint, setViewPoint] = useState<SalesReportPointDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const q = useQuery({
    queryKey: ["report-sales", activeTenantId, activeOutletId, dateFrom, dateTo],
    queryFn: () => fetchSalesReport(auth, { dateFrom, dateTo, outletId: activeOutletId }),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const refreshMut = useMutation({
    mutationFn: () => refreshDailyRollups(auth, { dateFrom, dateTo }),
    onSuccess: (res) => {
      setFeedback({ kind: "success", text: `Cache rollup ${res.data.refreshed_days} hari diperbarui dari transaksi aktual.` });
      void qc.invalidateQueries({ queryKey: ["report-sales", activeTenantId] });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyegarkan rollup." }),
  });

  const rollupRows: RollupRow[] = useMemo(
    () => (q.data?.data.daily_rollups ?? []).map((r) => ({ ...r })),
    [q.data?.data.daily_rollups],
  );

  const columns: CraftTableProps<RollupRow>["columns"] = useMemo(
    () => [
      { key: "metric_date", label_id: "Tanggal", label_en: "Date", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{String(v ?? "")}</span> },
      { key: "orders_count", label_id: "Order", label_en: "Orders", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{String(v ?? 0)}</span> },
      { key: "gross_revenue", label_id: "Omzet Kotor", label_en: "Gross", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{fmtIdr(String(v ?? "0"))}</span> },
      { key: "net_revenue", label_id: "Omzet Bersih", label_en: "Net", sortable: true, render: (v: unknown) => <span className="font-mono text-xs font-semibold tabular-nums">{fmtIdr(String(v ?? "0"))}</span> },
      { key: "direct_cogs", label_id: "Direct COGS", label_en: "COGS", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{fmtIdr(String(v ?? "0"))}</span> },
      { key: "waste_expense", label_id: "Waste", label_en: "Waste", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{fmtIdr(String(v ?? "0"))}</span> },
      { key: "gateway_fee", label_id: "Fee Gateway", label_en: "Fee", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{fmtIdr(String(v ?? "0"))}</span> },
    ],
    [],
  );

  const d = q.data?.data;

  return (
    <ReportsPageShell
      title="Penjualan & SKU"
      subtitle="Analitik omzet per kanal, SKU terlaris, dan cache daily_metric_rollups (transaksi read-only terisolasi dari POS)."
    >
      <div className="space-y-4">
        {feedback ? (
          <div className={`rounded-xl border px-4 py-2.5 text-sm ${feedback.kind === "success" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]"}`}>
            {feedback.text}
          </div>
        ) : null}

        <SurfaceCard className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1">
            <label htmlFor="sales-rep-from" className="block text-xs font-semibold">Tanggal Awal</label>
            <CraftDateInput id="sales-rep-from" value={dateFrom} onChange={setDateFrom} />
          </div>
          <div className="space-y-1">
            <label htmlFor="sales-rep-to" className="block text-xs font-semibold">Tanggal Akhir</label>
            <CraftDateInput id="sales-rep-to" value={dateTo} onChange={setDateTo} />
          </div>
          <ActionButton type="button" variant="secondary" disabled={refreshMut.isPending} onClick={() => refreshMut.mutate()}>
            {refreshMut.isPending ? "Menyegarkan..." : "Segarkan Rollup Harian"}
          </ActionButton>
        </SurfaceCard>

        {q.isLoading ? (
          <SkeletonBlock className="h-44 w-full" />
        ) : q.isError ? (
          <ErrorState
            message={q.error instanceof Error ? q.error.message : "Gagal memuat laporan penjualan."}
            onRetry={() => void q.refetch()}
          />
        ) : d ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Total Pesanan</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{d.total_orders}</p></SurfaceCard>
              <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Omzet Kotor</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{fmtIdr(d.gross_revenue)}</p></SurfaceCard>
              <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Direct COGS (Rollup)</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{fmtIdr(d.direct_cogs)}</p></SurfaceCard>
              <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Fee Gateway</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{fmtIdr(d.total_gateway_fee)}</p></SurfaceCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <SurfaceCard className="space-y-3 p-4">
                <h2 className="text-sm font-bold">Distribusi per Kanal</h2>
                {d.channels.length === 0 ? (
                  <EmptyState title="Belum ada transaksi" description="Tidak ada pesanan selesai pada rentang tanggal ini." />
                ) : (
                  <div className="space-y-2">
                    {d.channels.map((c) => (
                      <div key={c.channel} className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2 text-sm">
                        <div className="flex items-center gap-2"><StatusBadge label={c.channel} tone="info" /><span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">{c.orders_count} order</span></div>
                        <span className="font-mono font-semibold tabular-nums">{fmtIdr(c.revenue)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>

              <SurfaceCard className="space-y-3 p-4">
                <h2 className="text-sm font-bold">Top SKU Terlaris</h2>
                {d.top_skus.length === 0 ? (
                  <EmptyState title="Belum ada data SKU" description="Selesaikan pesanan POS atau storefront untuk melihat peringkat produk." />
                ) : (
                  <div className="space-y-2">
                    {d.top_skus.map((s) => (
                      <div key={s.sku_name} className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2 text-sm">
                        <span className="truncate font-medium">{s.sku_name}</span>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">{s.qty_sold} pcs</span>
                          <span className="font-mono font-semibold tabular-nums">{fmtIdr(s.revenue)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            </div>

            <SurfaceCard className="space-y-3 p-4">
              <h2 className="text-sm font-bold">Tren Rollup Harian (`daily_metric_rollups`)</h2>
              {rollupRows.length === 0 ? (
                <EmptyState title="Rollup belum terisi" description="Klik Segarkan Rollup Harian untuk membangun ringkasan langsung dari database." />
              ) : (
                <CraftTable<RollupRow>
                  tableId="tenant-report-sales-rollups"
                  tier="enterprise"
                  language="id"
                  data={rollupRows}
                  columns={columns}
                  searchPlaceholder="Cari tanggal rollup..."
                  emptyMessage="Rollup harian belum terisi."
                  enableAuditDrawer={false}
                  actions={(row) => (
                    <RowActions onView={() => setViewPoint(row)} viewLabel={`Detail penjualan ${row.metric_date}`} />
                  )}
                  onRefresh={() => void q.refetch()}
                />
              )}
            </SurfaceCard>
            <SalesRollupDetailDrawer point={viewPoint} onClose={() => setViewPoint(null)} />
          </>
        ) : null}
      </div>
    </ReportsPageShell>
  );
}
