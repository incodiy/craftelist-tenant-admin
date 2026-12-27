"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { ReportsPageShell } from "@/features/reports/ReportsSubNav";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import type { ReportExportType } from "@/lib/exports-api";
import {
  createReportSchedule,
  listReportSchedules,
  updateReportSchedule,
} from "@/lib/reports-hub-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { availableReportTypesForRole, labelReportType } from "./exports-config";

export function ReportScheduleFormPage({ scheduleId }: { scheduleId?: string }) {
  const isEdit = Boolean(scheduleId);
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const reportOpts = useMemo(() => availableReportTypesForRole(activeRole, true), [activeRole]);
  const [reportType, setReportType] = useState<string>(reportOpts[0]?.value ?? "SALES_SUMMARY");
  const [exportFormat, setExportFormat] = useState("CSV");
  const [cadence, setCadence] = useState("WEEKLY");
  const [channel, setChannel] = useState("EMAIL");
  const [target, setTarget] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [prefilled, setPrefilled] = useState(false);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const listQ = useQuery({
    queryKey: ["report-schedules", activeTenantId],
    queryFn: () => listReportSchedules(auth),
    enabled: Boolean(accessToken && activeTenantId && isEdit),
  });
  const existing = isEdit ? (listQ.data?.data ?? []).find((s) => s.id === scheduleId) ?? null : null;

  useEffect(() => {
    if (isEdit && existing && !prefilled) {
      setReportType(existing.report_type);
      setExportFormat(existing.export_format);
      setCadence(existing.cadence);
      setChannel(existing.channel);
      setTarget(existing.recipient_target);
      setIsActive(existing.is_active);
      setPrefilled(true);
    }
  }, [isEdit, existing, prefilled]);

  const saveMut = useMutation({
    mutationFn: async (): Promise<void> => {
      if (isEdit && scheduleId) {
        await updateReportSchedule(
          scheduleId,
          { report_type: reportType, export_format: exportFormat, cadence, channel, recipient_target: target.trim(), is_active: isActive },
          auth,
        );
      } else {
        await createReportSchedule(
          { report_type: reportType, export_format: exportFormat, cadence, channel, recipient_target: target.trim() },
          auth,
        );
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["report-schedules", activeTenantId] });
      router.push("/reports/exports");
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan jadwal laporan." }),
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    if (target.trim().length < 4) {
      setFeedback({ kind: "error", text: "Tujuan penerima minimal 4 karakter." });
      return;
    }
    saveMut.mutate();
  };

  return (
    <ReportsPageShell
      title={isEdit ? "Edit Jadwal Laporan Aman" : "Tambah Jadwal Laporan Aman"}
      subtitle="Worker hanya mengirim tautan terautentikasi berbatas waktu (≤ 5 menit), nol lampiran sensitif."
      action={
        <Link href="/reports/exports" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
          ← Kembali ke Pusat Ekspor
        </Link>
      }
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {isEdit && listQ.isLoading ? (
        <SkeletonBlock className="h-52 w-full" />
      ) : isEdit && listQ.isError ? (
        <ErrorState message={listQ.error.message} onRetry={() => void listQ.refetch()} />
      ) : isEdit && !existing ? (
        <ErrorState message="Jadwal laporan tidak ditemukan." onRetry={() => void listQ.refetch()} />
      ) : (
        <form onSubmit={onSubmit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide">Konfigurasi Pengiriman</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <CraftSelect
                id="sch-report"
                label="Jenis Laporan"
                value={reportType}
                onChange={(v) => setReportType(v as ReportExportType)}
                options={reportOpts.map((o) => ({ value: o.value, label: o.label }))}
              />
              <CraftSelect
                id="sch-format"
                label="Format File"
                value={exportFormat}
                onChange={setExportFormat}
                options={[
                  { value: "CSV", label: "CSV" },
                  { value: "XLSX", label: "XLSX" },
                  { value: "PDF", label: "PDF Async" },
                ]}
              />
              <CraftSelect
                id="sch-cadence"
                label="Frekuensi"
                value={cadence}
                onChange={setCadence}
                options={[
                  { value: "DAILY", label: "Harian" },
                  { value: "WEEKLY", label: "Mingguan" },
                  { value: "MONTHLY", label: "Bulanan" },
                ]}
              />
              <CraftSelect
                id="sch-channel"
                label="Kanal Tautan Aman"
                value={channel}
                onChange={setChannel}
                options={[
                  { value: "EMAIL", label: "Email" },
                  { value: "WHATSAPP", label: "WhatsApp" },
                ]}
              />
              <label className="space-y-1.5 text-xs font-semibold sm:col-span-2">
                <span>Tujuan Penerima *</span>
                <input required value={target} onChange={(e) => setTarget(e.target.value)} placeholder="owner@domain.id / 628123456789" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm focus:border-[var(--primary)] focus:outline-none" />
              </label>
              {isEdit ? (
                <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                  Jadwal Aktif (hilangkan centang untuk menjeda sementara)
                </label>
              ) : null}
            </div>
          </SurfaceCard>
          <aside className="space-y-4 lg:sticky lg:top-20">
            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide">Pratinjau Jadwal</h3>
                <StatusBadge label={isActive ? "Aktif" : "Dijeda"} tone={isActive ? "success" : "warning"} dot />
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Laporan</dt><dd className="font-semibold text-right">{labelReportType(reportType)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Format / Siklus</dt><dd className="font-mono">{exportFormat} · {cadence}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Kanal</dt><dd className="font-semibold">{channel}</dd></div>
              </dl>
              <ActionButton type="submit" disabled={saveMut.isPending} className="min-h-10 w-full">
                {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan Jadwal"}
              </ActionButton>
            </SurfaceCard>
          </aside>
        </form>
      )}
    </ReportsPageShell>
  );
}
