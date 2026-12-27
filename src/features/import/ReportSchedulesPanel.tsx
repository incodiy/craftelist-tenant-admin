"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  ErrorState,
  RowActions,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { ReportExportType } from "@/lib/exports-api";
import {
  createReportSchedule,
  deleteReportSchedule,
  listReportSchedules,
  type ReportScheduleDto,
} from "@/lib/reports-hub-api";
import { availableReportTypesForRole, labelReportType } from "./exports-config";

type ScheduleRow = ReportScheduleDto & Record<string, unknown>;

export function ReportSchedulesPanel({
  auth,
  role,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  role: string | null;
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}) {
  const qc = useQueryClient();
  const reportOpts = useMemo(() => availableReportTypesForRole(role, true), [role]);
  const [reportType, setReportType] = useState(reportOpts[0]?.value ?? "SALES_SUMMARY");
  const [exportFormat, setExportFormat] = useState("CSV");
  const [cadence, setCadence] = useState("WEEKLY");
  const [channel, setChannel] = useState("EMAIL");
  const [target, setTarget] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ReportScheduleDto | null>(null);

  const q = useQuery({
    queryKey: ["report-schedules", auth.tenantId],
    queryFn: () => listReportSchedules(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const createMut = useMutation({
    mutationFn: () =>
      createReportSchedule(
        { report_type: reportType, export_format: exportFormat, cadence, channel, recipient_target: target.trim() },
        auth,
      ),
    onSuccess: () => {
      setTarget("");
      void qc.invalidateQueries({ queryKey: ["report-schedules", auth.tenantId] });
      onFeedback({ kind: "success", text: "Jadwal laporan tautan aman berhasil ditambahkan." });
    },
    onError: (err) => onFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal membuat jadwal." }),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteReportSchedule(id, auth),
    onSuccess: () => {
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ["report-schedules", auth.tenantId] });
      onFeedback({ kind: "success", text: "Jadwal laporan berhasil dihapus." });
    },
    onError: (err) => {
      setDeleteTarget(null);
      onFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus jadwal." });
    },
  });

  const rows: ScheduleRow[] = useMemo(() => (q.data?.data ?? []).map((r) => ({ ...r })), [q.data?.data]);
  const columns: CraftTableProps<ScheduleRow>["columns"] = useMemo(
    () => [
      { key: "report_type", label_id: "Laporan", label_en: "Report", sortable: true, render: (v: unknown) => <span className="font-semibold">{labelReportType(String(v ?? ""))}</span> },
      { key: "export_format", label_id: "Format", label_en: "Format", sortable: true, render: (v: unknown) => <StatusBadge label={String(v ?? "")} tone="info" /> },
      { key: "cadence", label_id: "Frekuensi", label_en: "Cadence", sortable: true },
      { key: "channel", label_id: "Kanal", label_en: "Channel", sortable: true },
      { key: "recipient_target", label_id: "Tujuan", label_en: "Recipient", sortable: false, render: (v: unknown) => <span className="font-mono text-xs">{String(v ?? "")}</span> },
      {
        key: "id",
        label_id: "Aksi",
        label_en: "Actions",
        sortable: false,
        render: (_v: unknown, r: ScheduleRow) => (
          <RowActions onDelete={() => setDeleteTarget(r)} deleteLabel="Hapus jadwal laporan" />
        ),
      },
    ],
    [],
  );

  return (
    <SurfaceCard className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Jadwal Laporan Otomatis (Tautan Aman)</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Worker hanya mengirim tautan terautentikasi berbatas waktu — nol lampiran PDF/XLSX sensitif di email atau WhatsApp.
          </p>
        </div>
        <StatusBadge label="Reporting FULL" tone="info" dot />
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
        <CraftSelect
          id="sched-report"
          label="Jenis Laporan"
          value={reportType}
          onChange={(v) => setReportType(v as ReportExportType)}
          options={reportOpts.map((o) => ({ value: o.value, label: o.label }))}
        />
        <CraftSelect id="sched-format" label="Format" value={exportFormat} onChange={setExportFormat} options={[{ value: "CSV", label: "CSV" }, { value: "XLSX", label: "XLSX" }, { value: "PDF", label: "PDF Async" }]} />
        <CraftSelect id="sched-cadence" label="Frekuensi" value={cadence} onChange={setCadence} options={[{ value: "DAILY", label: "Harian" }, { value: "WEEKLY", label: "Mingguan" }, { value: "MONTHLY", label: "Bulanan" }]} />
        <CraftSelect id="sched-channel" label="Kanal" value={channel} onChange={setChannel} options={[{ value: "EMAIL", label: "Email" }, { value: "WHATSAPP", label: "WhatsApp" }]} />
        <div className="space-y-1.5">
          <label htmlFor="sched-target" className="block text-xs font-semibold text-[var(--text)]">Tujuan Penerima</label>
          <input
            id="sched-target"
            type="text"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="owner@domain.id / 628..."
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm text-[var(--text)] outline-none focus:border-[var(--primary)]"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <ActionButton type="button" disabled={createMut.isPending || target.trim().length < 4} onClick={() => createMut.mutate()}>
          {createMut.isPending ? "Menyimpan..." : "Tambah Jadwal Aman"}
        </ActionButton>
      </div>

      {q.isLoading ? (
        <SkeletonBlock className="h-28 w-full" />
      ) : q.isError ? (
        <ErrorState message={q.error instanceof Error ? q.error.message : "Gagal memuat jadwal laporan."} onRetry={() => void q.refetch()} />
      ) : (
        <CraftTable<ScheduleRow>
          tableId="tenant-report-schedules"
          tier="enterprise"
          language="id"
          data={rows}
          columns={columns}
          searchPlaceholder="Cari jadwal laporan..."
          emptyMessage="Belum ada jadwal laporan otomatis."
          onRefresh={() => void q.refetch()}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Jadwal Laporan?"
        description="Worker tidak akan lagi mengirim tautan laporan otomatis untuk jadwal ini."
        confirmLabel="Hapus"
        cancelLabel="Batal"
        danger
        onConfirm={() => { if (deleteTarget) delMut.mutate(deleteTarget.id); }}
        onCancel={() => setDeleteTarget(null)}
      />
    </SurfaceCard>
  );
}
