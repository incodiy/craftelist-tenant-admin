"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  DetailDrawer,
  DetailKeyValueGrid,
  ErrorState,
  RowActions,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  deleteReportSchedule,
  listReportSchedules,
  type ReportScheduleDto,
} from "@/lib/reports-hub-api";
import { labelReportType } from "./exports-config";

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
  void role;
  const router = useRouter();
  const qc = useQueryClient();
  const [detailTarget, setDetailTarget] = useState<ReportScheduleDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReportScheduleDto | null>(null);

  const q = useQuery({
    queryKey: ["report-schedules", auth.tenantId],
    queryFn: () => listReportSchedules(auth),
    enabled: Boolean(auth.token && auth.tenantId),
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
      { key: "is_active", label_id: "Status", label_en: "Status", sortable: true, render: (v: unknown) => <StatusBadge label={v ? "Aktif" : "Dijeda"} tone={v ? "success" : "warning"} dot /> },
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
        <Link
          href="/reports/schedules/create"
          className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90"
        >
          + Tambah Jadwal Aman
        </Link>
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
          enableColumnToggle
          enableRowDuplicate={false}
          enableAuditDrawer={false}
          onRowClick={(r) => setDetailTarget(r)}
          onRefresh={() => void q.refetch()}
          actions={(r) => (
            <RowActions
              onView={() => setDetailTarget(r)}
              viewLabel="Lihat detail jadwal"
              onEdit={() => router.push(`/reports/schedules/${r.id}/edit`)}
              editLabel="Edit jadwal laporan"
              onDelete={() => setDeleteTarget(r)}
              deleteLabel="Hapus jadwal laporan"
            />
          )}
        />
      )}

      <DetailDrawer
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        maxWidthClass="max-w-md"
        title={detailTarget ? `Jadwal: ${labelReportType(detailTarget.report_type)}` : "Detail Jadwal"}
        badge={
          detailTarget ? (
            <StatusBadge
              label={detailTarget.is_active ? "Aktif" : "Dijeda"}
              tone={detailTarget.is_active ? "success" : "warning"}
              dot
            />
          ) : null
        }
        footer={
          <>
            {detailTarget ? (
              <Link
                href={`/reports/schedules/${detailTarget.id}/edit`}
                className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)]"
              >
                Edit Jadwal
              </Link>
            ) : null}
            <ActionButton variant="secondary" onClick={() => setDetailTarget(null)}>Tutup</ActionButton>
          </>
        }
      >
        {detailTarget ? (
          <DetailKeyValueGrid
            items={[
              { label: "Format", value: detailTarget.export_format, mono: true },
              { label: "Frekuensi", value: detailTarget.cadence, mono: true },
              { label: "Kanal", value: detailTarget.channel },
              { label: "Tujuan", value: detailTarget.recipient_target, mono: true },
              { label: "Terakhir Jalan", value: detailTarget.last_run_at ? new Date(detailTarget.last_run_at).toLocaleString("id-ID") : null, mono: true },
              { label: "Jadwal Berikutnya", value: detailTarget.next_run_at ? new Date(detailTarget.next_run_at).toLocaleString("id-ID") : null, mono: true },
            ]}
          />
        ) : null}
      </DetailDrawer>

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
