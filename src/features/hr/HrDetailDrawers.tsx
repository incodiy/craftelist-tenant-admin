"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ActionButton,
  DetailDrawer,
  DetailKeyValueGrid,
  ErrorState,
  formatIdr,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getAttendanceSelfieUrl, type AttendanceLogDto } from "@/lib/hr-api";
import type {
  CashAdvanceDto,
  LeaveRequestDto,
  OvertimeRequestDto,
  PayrollItemDto,
  TaxTerBracketDto,
} from "@/lib/hr-full-api";

export function AttendanceDetailDrawer({
  auth,
  log,
  onClose,
}: {
  auth: TenantAuthOptions;
  log: AttendanceLogDto | null;
  onClose: () => void;
}) {
  const selfieQ = useQuery({
    queryKey: ["hr", "attendance-selfie", auth.tenantId, log?.id],
    queryFn: () => getAttendanceSelfieUrl(auth, log!.id),
    enabled: Boolean(auth.token && auth.tenantId && log?.id && log.selfie_asset_id),
    staleTime: 60_000,
  });

  return (
    <DetailDrawer
      open={Boolean(log)}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={log ? `Log Absensi — ${log.employee_name}` : "Detail Absensi"}
      subtitle={log ? `${log.employee_code} · Tanggal shift ${log.shift_work_date}` : undefined}
      badge={log ? <StatusBadge label={log.source} tone="neutral" /> : null}
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {log ? (
        <div className="space-y-4">
          <DetailKeyValueGrid
            items={[
              { label: "Jam Masuk", value: log.clock_in_at ? new Date(log.clock_in_at).toLocaleString("id-ID") : null, mono: true },
              { label: "Jam Keluar", value: log.clock_out_at ? new Date(log.clock_out_at).toLocaleString("id-ID") : null, mono: true },
              { label: "Keterlambatan", value: `${log.late_minutes} menit`, mono: true },
              { label: "Lupa Clock-Out", value: log.missing_clockout ? "Ya" : "Tidak" },
              { label: "Catatan", value: log.notes, fullWidth: true },
            ]}
          />
          {log.selfie_asset_id ? (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--text)]">Foto Selfie (Tautan Privat ≤ 5 menit)</p>
              {selfieQ.isLoading ? (
                <SkeletonBlock className="h-44 w-full" />
              ) : selfieQ.isError ? (
                <ErrorState message={selfieQ.error.message} onRetry={() => void selfieQ.refetch()} />
              ) : selfieQ.data?.data.signed_url ? (
                <img
                  src={selfieQ.data.data.signed_url}
                  alt={`Selfie absensi ${log.employee_name}`}
                  className="max-h-72 w-full rounded-xl border border-[var(--border)] object-cover"
                />
              ) : null}
            </div>
          ) : (
            <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs text-[var(--text-muted)]">
              Entri absensi ini tidak memiliki lampiran foto selfie (mis. koreksi manual supervisor).
            </p>
          )}
        </div>
      ) : null}
    </DetailDrawer>
  );
}

export function LeaveDetailDrawer({
  item,
  onClose,
}: {
  item: LeaveRequestDto | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={item ? `Pengajuan Cuti — ${item.employee_name}` : "Detail Cuti"}
      subtitle={item ? `${item.employee_code} · ${item.leave_type_name}` : undefined}
      badge={item ? <StatusBadge label={item.status} tone={item.status === "APPROVED" ? "success" : item.status === "REJECTED" ? "danger" : "warning"} dot /> : null}
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {item ? (
        <DetailKeyValueGrid
          items={[
            { label: "Mulai Cuti", value: item.start_date, mono: true },
            { label: "Selesai Cuti", value: item.end_date, mono: true },
            { label: "Durasi", value: `${item.total_days} hari`, mono: true },
            { label: "Diajukan", value: new Date(item.created_at).toLocaleString("id-ID"), mono: true },
            { label: "Waktu Keputusan", value: item.approved_at ? new Date(item.approved_at).toLocaleString("id-ID") : null, mono: true, fullWidth: true },
            { label: "Alasan Cuti", value: item.reason, fullWidth: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}

export function OvertimeDetailDrawer({
  item,
  onClose,
}: {
  item: OvertimeRequestDto | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={item ? `Pengajuan Lembur — ${item.employee_name}` : "Detail Lembur"}
      subtitle={item ? `${item.employee_code} · ${item.work_date}` : undefined}
      badge={item ? <StatusBadge label={item.status} tone={item.status === "APPROVED" ? "success" : item.status === "REJECTED" ? "danger" : "warning"} dot /> : null}
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {item ? (
        <DetailKeyValueGrid
          items={[
            { label: "Tanggal Lembur", value: item.work_date, mono: true },
            { label: "Durasi & Pengali", value: `${item.hours} jam × ${item.multiplier}x`, mono: true },
            { label: "Diajukan", value: new Date(item.created_at).toLocaleString("id-ID"), mono: true },
            { label: "Waktu Keputusan", value: item.approved_at ? new Date(item.approved_at).toLocaleString("id-ID") : null, mono: true },
            { label: "Catatan", value: item.notes, fullWidth: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}

export function CashAdvanceDetailDrawer({
  item,
  onClose,
}: {
  item: CashAdvanceDto | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={item ? `Kasbon — ${item.employee_name}` : "Detail Kasbon"}
      subtitle={item?.employee_code}
      badge={item ? <StatusBadge label={item.status} tone={item.status === "REPAID" ? "success" : item.status === "DISBURSED" ? "warning" : "neutral"} dot /> : null}
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {item ? (
        <DetailKeyValueGrid
          items={[
            { label: "Nominal Kasbon", value: formatIdr(item.amount), mono: true },
            { label: "Sisa Piutang", value: formatIdr(item.remaining_balance), mono: true },
            { label: "Cicilan / Bulan", value: formatIdr(item.installment_amount), mono: true },
            { label: "Tanggal Cair", value: item.disbursed_at, mono: true },
            { label: "Dibuat", value: new Date(item.created_at).toLocaleString("id-ID"), mono: true, fullWidth: true },
            { label: "Catatan", value: item.notes, fullWidth: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}

export function PayrollItemDetailDrawer({
  item,
  onClose,
  onDownloadPdf,
}: {
  item: PayrollItemDto | null;
  onClose: () => void;
  onDownloadPdf?: (item: PayrollItemDto) => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      title={item ? `Pratinjau Slip Gaji — ${item.employee_name}` : "Pratinjau Slip Gaji"}
      subtitle={item ? `${item.employee_code} · Metode Pajak: ${item.tax_method}` : undefined}
      footer={
        <>
          {item && onDownloadPdf ? (
            <ActionButton onClick={() => onDownloadPdf(item)}>Unduh Slip PDF</ActionButton>
          ) : null}
          <ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>
        </>
      }
    >
      {item ? (
        <div className="space-y-4">
          <DetailKeyValueGrid
            items={[
              { label: "Gaji Pokok", value: formatIdr(item.base_salary_snapshot), mono: true },
              { label: "Lembur", value: formatIdr(item.overtime_pay), mono: true },
              { label: "Pendapatan Lain", value: formatIdr(item.other_earnings), mono: true },
              { label: "Total Bruto", value: formatIdr(item.gross_pay), mono: true },
              { label: "BPJS Perusahaan", value: formatIdr(item.bpjs_company), mono: true },
              { label: "BPJS Karyawan", value: formatIdr(item.bpjs_employee), mono: true },
              { label: `PPh 21 (${item.applied_ter_rate}%)`, value: formatIdr(item.pph21_ter), mono: true },
              { label: "Potongan Kasbon", value: formatIdr(item.cash_advance_deduction), mono: true },
              { label: "Potongan Lain", value: formatIdr(item.other_deductions), mono: true },
              { label: "Take Home Pay", value: formatIdr(item.net_pay), mono: true },
            ]}
          />
          {item.breakdown_json.length > 0 ? (
            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] text-xs">
              {item.breakdown_json.map((b, i) => (
                <div key={`${b.code}-${i}`} className="flex items-center justify-between px-3 py-2">
                  <span className="font-mono font-semibold text-[var(--text)]">{b.code} ({b.kind})</span>
                  <span className="font-mono tabular-nums">{formatIdr(b.amount)}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </DetailDrawer>
  );
}

export function TerBracketDetailDrawer({
  item,
  onClose,
}: {
  item: TaxTerBracketDto | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={item ? `Tarif PPh 21 TER ${item.ter_category}` : "Detail TER"}
      badge={
        item ? (
          <StatusBadge
            label={item.tenant_id ? "Kustom Tenant" : "Regulasi Nasional"}
            tone={item.tenant_id ? "info" : "neutral"}
          />
        ) : null
      }
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {item ? (
        <DetailKeyValueGrid
          items={[
            { label: "Kategori", value: `TER ${item.ter_category}` },
            { label: "Tarif Efektif", value: `${item.rate_percent}%`, mono: true },
            { label: "Bruto Min", value: formatIdr(item.gross_min), mono: true },
            { label: "Bruto Maks", value: item.gross_max ? formatIdr(item.gross_max) : "Tanpa batas", mono: true },
            { label: "Berlaku Mulai", value: item.effective_from, mono: true },
            { label: "Berlaku Sampai", value: item.effective_to ?? "Masih berlaku", mono: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}
