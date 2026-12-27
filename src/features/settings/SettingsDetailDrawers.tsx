"use client";

import {
  ActionButton,
  DetailDrawer,
  DetailKeyValueGrid,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { ReportExportJobDto } from "@/lib/exports-api";
import {
  labelExportStatus,
  labelReportType,
  toneForExportStatus,
} from "@/features/import/exports-config";
import { formatImportDateTime } from "@/features/import/import-config";
import {
  formatPrivacyDateTime,
  getRequestStatusMeta,
  getRequestTypeLabel,
  getSourceChannelLabel,
} from "./privacy-config";

export interface PrivacyTicketSummary {
  id: string;
  request_type: string;
  source_channel: string;
  status: string;
  reason?: string | null;
  export_asset_id?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export function PrivacyTicketDetailDrawer({
  ticket,
  onClose,
}: {
  ticket: PrivacyTicketSummary | null;
  onClose: () => void;
}) {
  const statusMeta = ticket ? getRequestStatusMeta(ticket.status) : null;
  return (
    <DetailDrawer
      open={Boolean(ticket)}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={ticket ? `Tiket UU PDP #${ticket.id.slice(0, 8)}` : "Detail Tiket"}
      badge={statusMeta ? <StatusBadge label={statusMeta.label} tone={statusMeta.tone} dot /> : null}
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {ticket ? (
        <DetailKeyValueGrid
          items={[
            { label: "ID Lengkap", value: ticket.id, mono: true, fullWidth: true },
            { label: "Jenis Permintaan", value: getRequestTypeLabel(ticket.request_type) },
            { label: "Kanal Pengajuan", value: getSourceChannelLabel(ticket.source_channel) },
            { label: "Diajukan Pada", value: formatPrivacyDateTime(ticket.created_at), mono: true },
            { label: "Selesai Pada", value: ticket.completed_at ? formatPrivacyDateTime(ticket.completed_at) : null, mono: true },
            { label: "Alasan / Catatan", value: ticket.reason, fullWidth: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}

export function ReportExportDetailDrawer({
  job,
  onClose,
}: {
  job: ReportExportJobDto | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(job)}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={job ? `Ekspor ${labelReportType(job.report_type)}` : "Detail Ekspor"}
      subtitle={job ? `Format: ${job.export_format} · ${formatImportDateTime(job.created_at)}` : undefined}
      badge={
        job ? (
          <StatusBadge label={labelExportStatus(job.status)} tone={toneForExportStatus(job.status)} dot />
        ) : null
      }
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {job ? (
        <div className="space-y-4">
          <DetailKeyValueGrid
            items={[
              { label: "ID Job", value: job.id, mono: true, fullWidth: true },
              { label: "Format File", value: job.export_format, mono: true },
              { label: "Jumlah Baris", value: String(job.row_count), mono: true },
              { label: "Rentang Tanggal", value: `${job.filter_params.date_from} s.d. ${job.filter_params.date_to}`, mono: true },
              { label: "Outlet Filter", value: job.filter_params.outlet_id ?? "Semua Outlet", mono: true },
              { label: "Waktu Selesai", value: job.completed_at ? formatImportDateTime(job.completed_at) : null, mono: true },
              { label: "Tautan Privat Siap", value: job.has_output_asset ? "Ya (signed URL ≤ 5 menit)" : "Sinkron / Belum ada" },
            ]}
          />
          {job.error_summary ? (
            <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/45 p-3 text-xs text-[var(--danger-fg)]">
              <p className="font-bold">Ringkasan Error</p>
              <p className="mt-1 font-mono break-words">{job.error_summary}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </DetailDrawer>
  );
}
