"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  CraftDateInput,
  EmptyState,
  ErrorState,
  RowActions,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { ReportsPageShell } from "./ReportsSubNav";
import { HrReportDetailDrawer } from "./ReportDetailDrawers";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useTenantContextStore } from "@/stores/tenant-context";
import { fetchHrReport, type HrReportRowDto } from "@/lib/reports-hub-api";
import { defaultMonthRange } from "@/features/import/exports-config";

type HrRow = HrReportRowDto & Record<string, unknown>;

function fmtIdr(raw: string | null | undefined): string {
  const n = Number(raw ?? 0);
  return `Rp ${Number.isFinite(n) ? n.toLocaleString("id-ID", { maximumFractionDigits: 0 }) : "0"}`;
}

export function HrReportHub() {
  const { accessToken, activeTenantId } = useTenantContextStore();
  const { activeOutletId } = useActiveOutlet();
  const auth = useMemo(() => ({ token: accessToken, tenantId: activeTenantId }), [accessToken, activeTenantId]);
  const init = useMemo(() => defaultMonthRange(), []);
  const [dateFrom, setDateFrom] = useState(init.dateFrom);
  const [dateTo, setDateTo] = useState(init.dateTo);
  const [viewRow, setViewRow] = useState<HrReportRowDto | null>(null);

  const q = useQuery({
    queryKey: ["report-hr", activeTenantId, activeOutletId, dateFrom, dateTo],
    queryFn: () => fetchHrReport(auth, { dateFrom, dateTo, outletId: activeOutletId }),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const rows: HrRow[] = useMemo(
    () => (q.data?.data.rows ?? []).map((r) => ({ ...r })),
    [q.data?.data.rows],
  );

  const columns: CraftTableProps<HrRow>["columns"] = useMemo(
    () => [
      { key: "employee_code", label_id: "Kode", label_en: "Code", sortable: true, render: (v: unknown) => <span className="font-mono text-xs font-semibold">{String(v ?? "")}</span> },
      { key: "full_name", label_id: "Nama Karyawan", label_en: "Name", sortable: true },
      { key: "outlet_label", label_id: "Cost Center", label_en: "Cost Center", sortable: true, render: (v: unknown) => <StatusBadge label={String(v ?? "Alokasi HQ")} tone="info" /> },
      { key: "present_days", label_id: "Hadir", label_en: "Present", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{String(v ?? 0)}</span> },
      { key: "late_days", label_id: "Telat", label_en: "Late", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{String(v ?? 0)}</span> },
      { key: "overtime_minutes", label_id: "Lembur (mnt)", label_en: "OT Min", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{String(v ?? 0)}</span> },
      { key: "missing_clockouts", label_id: "Lupa Pulang", label_en: "Missing", sortable: true, render: (v: unknown) => <span className="font-mono text-xs tabular-nums">{String(v ?? 0)}</span> },
    ],
    [],
  );

  const d = q.data?.data;

  return (
    <ReportsPageShell
      title="SDM & Payroll"
      subtitle="Rekap kehadiran, keterlambatan, lembur, dan ringkasan kasbon/payroll (mengikuti tier aktif modul SDM)."
      sourceModuleCode="hr"
      sourceModuleName="SDM & Karyawan"
    >
      <div className="space-y-4">
        <SurfaceCard className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1">
            <label htmlFor="hr-rep-from" className="block text-xs font-semibold">Tanggal Awal</label>
            <CraftDateInput id="hr-rep-from" value={dateFrom} onChange={setDateFrom} />
          </div>
          <div className="space-y-1">
            <label htmlFor="hr-rep-to" className="block text-xs font-semibold">Tanggal Akhir</label>
            <CraftDateInput id="hr-rep-to" value={dateTo} onChange={setDateTo} />
          </div>
          {d && !d.payroll_included ? (
            <StatusBadge label="Ringkasan Payroll memerlukan HR FULL (Owner / Admin HR)" tone="warning" dot />
          ) : null}
        </SurfaceCard>

        {q.isLoading ? (
          <SkeletonBlock className="h-44 w-full" />
        ) : q.isError ? (
          <ErrorState
            message={q.error instanceof Error ? q.error.message : "Gagal memuat laporan SDM."}
            onRetry={() => void q.refetch()}
          />
        ) : d ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Karyawan Aktif</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{d.active_employees}</p></SurfaceCard>
              <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Total Kehadiran</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{d.total_attendance_logs}</p></SurfaceCard>
              <SurfaceCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Total Lembur</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{d.total_overtime_minutes} mnt</p></SurfaceCard>
              <SurfaceCard className="p-4">
                <p className="text-xs text-[var(--text-muted)]">{d.payroll_included ? "Kasbon Aktif" : "Payroll"}</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                  {d.payroll_included ? fmtIdr(d.active_cash_advances) : "Terkunci (HR LITE)"}
                </p>
              </SurfaceCard>
            </div>
            <SurfaceCard className="space-y-3 p-4">
              <h2 className="text-sm font-bold">Rekap per Karyawan</h2>
              {rows.length === 0 ? (
                <EmptyState title="Belum ada karyawan" description="Tambahkan data karyawan dan catat absensi di menu SDM & Karyawan." />
              ) : (
                <CraftTable<HrRow>
                  tableId="tenant-report-hr-rows"
                  tier="enterprise"
                  language="id"
                  data={rows}
                  columns={columns}
                  searchPlaceholder="Cari kode atau nama karyawan..."
                  emptyMessage="Belum ada karyawan."
                  enableAuditDrawer={false}
                  actions={(row) => (
                    <RowActions onView={() => setViewRow(row)} viewLabel={`Detail ${row.full_name}`} />
                  )}
                  onRefresh={() => void q.refetch()}
                />
              )}
            </SurfaceCard>
            <HrReportDetailDrawer row={viewRow} onClose={() => setViewRow(null)} />
          </>
        ) : null}
      </div>
    </ReportsPageShell>
  );
}
