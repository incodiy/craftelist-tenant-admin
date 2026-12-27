"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
  Download,
  ErrorState,
  Info,
  RowActions,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  createReportExport,
  deleteReportExport,
  downloadReportExportCsv,
  listReportExports,
  type ReportExportJobDto,
  type ReportExportType,
} from "@/lib/exports-api";
import {
  availableReportTypesForRole,
  defaultMonthRange,
  labelExportStatus,
  labelReportType,
  toneForExportStatus,
  validateReportDateRange,
} from "./exports-config";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { formatImportDateTime } from "./import-config";

type ExportHistoryRow = ReportExportJobDto & Record<string, unknown>;

interface ReportExportsSectionProps {
  auth: TenantAuthOptions;
  role: string | null;
  outletOptions: { value: string; label: string }[];
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}

export function ReportExportsSection({
  auth,
  role,
  outletOptions,
  onFeedback,
}: ReportExportsSectionProps) {
  const qc = useQueryClient();
  const initialRange = useMemo(() => defaultMonthRange(), []);
  const allowedReports = useMemo(() => availableReportTypesForRole(role), [role]);

  const [reportType, setReportType] = useState<ReportExportType>(
    allowedReports[0]?.value ?? "SALES_SUMMARY",
  );
  const [dateFrom, setDateFrom] = useState(initialRange.dateFrom);
  const [dateTo, setDateTo] = useState(initialRange.dateTo);
  const { activeOutletId } = useActiveOutlet();
  const [outletId, setOutletId] = useState(() => activeOutletId ?? "");
  useEffect(() => {
    setOutletId(activeOutletId ?? "");
  }, [activeOutletId]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReportExportJobDto | null>(null);

  const historyQuery = useQuery({
    queryKey: ["report-exports", auth.tenantId],
    queryFn: () => listReportExports(auth, { page: 1, perPage: 30 }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const handleDownload = async (jobId: string, label: string) => {
    setDownloadingId(jobId);
    try {
      const { filename, blob, rowCount } = await downloadReportExportCsv(jobId, auth);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      onFeedback({
        kind: "success",
        text: `Laporan ${label} (${rowCount} baris) diunduh ke '${filename}'.`,
      });
    } catch (err) {
      onFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengunduh file laporan.",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createReportExport(
        {
          report_type: reportType,
          export_format: "CSV",
          date_from: dateFrom,
          date_to: dateTo,
          outlet_id: outletId || null,
        },
        auth,
      ),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["report-exports", auth.tenantId] });
      onFeedback({
        kind: "success",
        text: `Ekspor ${labelReportType(res.data.report_type)} (${res.data.row_count} baris) berhasil dibuat.`,
      });
      void handleDownload(res.data.id, labelReportType(res.data.report_type));
    },
    onError: (err) =>
      onFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membuat ekspor laporan.",
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteReportExport(id, auth),
    onSuccess: () => {
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ["report-exports", auth.tenantId] });
      onFeedback({ kind: "success", text: "Riwayat ekspor laporan berhasil dihapus." });
    },
    onError: (err) => {
      setDeleteTarget(null);
      onFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus riwayat ekspor.",
      });
    },
  });

  const handleSubmit = () => {
    const err = validateReportDateRange(dateFrom, dateTo);
    if (err) {
      onFeedback({ kind: "error", text: err });
      return;
    }
    createMutation.mutate();
  };

  const rows: ExportHistoryRow[] = useMemo(
    () => (historyQuery.data?.data ?? []).map((i) => ({ ...i })),
    [historyQuery.data?.data],
  );

  const columns: CraftTableProps<ExportHistoryRow>["columns"] = useMemo(
    () => [
      {
        key: "created_at",
        label_id: "Waktu",
        label_en: "Created",
        sortable: true,
        render: (v: unknown) => (
          <span className="font-mono text-xs tabular-nums text-[var(--text)]">
            {formatImportDateTime(String(v ?? ""))}
          </span>
        ),
      },
      {
        key: "report_type",
        label_id: "Laporan",
        label_en: "Report",
        sortable: true,
        render: (v: unknown) => (
          <span className="font-semibold text-[var(--text)]">
            {labelReportType(String(v ?? ""))}
          </span>
        ),
      },
      {
        key: "filter_params",
        label_id: "Periode",
        label_en: "Period",
        sortable: false,
        render: (_v: unknown, r: ExportHistoryRow) => (
          <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
            {r.filter_params.date_from} s.d. {r.filter_params.date_to}
          </span>
        ),
      },
      {
        key: "status",
        label_id: "Status",
        label_en: "Status",
        sortable: true,
        render: (_v: unknown, r: ExportHistoryRow) => (
          <StatusBadge label={labelExportStatus(r.status)} tone={toneForExportStatus(r.status)} dot />
        ),
      },
      {
        key: "row_count",
        label_id: "Baris",
        label_en: "Rows",
        sortable: true,
        render: (v: unknown) => (
          <span className="font-mono text-xs tabular-nums text-[var(--text)]">
            {String(v ?? 0)}
          </span>
        ),
      },
      {
        key: "id",
        label_id: "Aksi",
        label_en: "Actions",
        sortable: false,
        render: (_v: unknown, r: ExportHistoryRow) => (
          <RowActions
            primaryAction={
              <button
                type="button"
                disabled={downloadingId === r.id}
                onClick={() => void handleDownload(r.id, labelReportType(r.report_type))}
                title="Unduh CSV"
                aria-label="Unduh CSV"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:text-[var(--primary)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            }
            onDelete={() => setDeleteTarget(r)}
            deleteLabel="Hapus riwayat ekspor"
          />
        ),
      },
    ],
    [downloadingId],
  );

  return (
    <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[var(--text)]">
            Ekspor Laporan Operasional &amp; Keuangan (PRD-F-26 Fase A)
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Rekap penjualan, HPP batch, mutasi FEFO, shift kasir, dan Laba Rugi Dual-Costing dalam
            format CSV UTF-8 BOM (tersanitasi CWE-1236, tercatat di audit log).
          </p>
        </div>
        <StatusBadge label="Format: CSV UTF-8 BOM" tone="info" dot />
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <CraftSelect
          id="report-export-type"
          label="Jenis Laporan"
          value={reportType}
          onChange={(val) => setReportType(val as ReportExportType)}
          options={allowedReports.map((r) => ({
            value: r.value,
            label: r.label,
            description: r.description,
          }))}
        />
        <CraftSelect
          id="report-export-outlet"
          label="Outlet"
          value={outletId}
          onChange={setOutletId}
          options={outletOptions}
        />
        <div className="space-y-1.5">
          <label htmlFor="report-date-from" className="block text-xs font-semibold text-[var(--text)]">
            Tanggal Awal
          </label>
          <CraftDateInput id="report-date-from" value={dateFrom} onChange={setDateFrom} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="report-date-to" className="block text-xs font-semibold text-[var(--text)]">
            Tanggal Akhir
          </label>
          <CraftDateInput id="report-date-to" value={dateTo} onChange={setDateTo} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <Info className="h-3.5 w-3.5 shrink-0 text-[var(--info-fg)]" aria-hidden="true" />
          Format biner XLSX &amp; PDF akan tersedia pada Fase B. HPP Batch &amp; Laba Rugi eksklusif Owner.
        </span>
        <ActionButton
          type="button"
          disabled={createMutation.isPending}
          onClick={handleSubmit}
          className="min-h-10"
        >
          <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {createMutation.isPending ? "Menyiapkan Laporan..." : "Buat & Unduh Laporan CSV"}
        </ActionButton>
      </div>

      {historyQuery.isLoading ? (
        <SkeletonBlock className="h-36 w-full" />
      ) : historyQuery.isError ? (
        <ErrorState
          message={
            historyQuery.error instanceof Error
              ? historyQuery.error.message
              : "Gagal memuat riwayat ekspor laporan."
          }
          onRetry={() => void historyQuery.refetch()}
        />
      ) : (
        <CraftTable<ExportHistoryRow>
          tableId="tenant-report-exports-history"
          tier="enterprise"
          language="id"
          data={rows}
          columns={columns}
          searchPlaceholder="Cari riwayat ekspor laporan..."
          emptyMessage="Belum ada riwayat ekspor laporan operasional."
          enableColumnToggle
          onRefresh={() => void historyQuery.refetch()}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Riwayat Ekspor?"
        description="Catatan riwayat ekspor ini akan dihapus dari daftar aktif (audit log tetap tersimpan)."
        confirmLabel="Hapus"
        cancelLabel="Batal"
        danger
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}
