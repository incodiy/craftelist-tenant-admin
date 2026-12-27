"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
  CraftSlidingTabs,
  DetailDrawer,
  ErrorState,
  RowActions,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { tenantRequest } from "@/lib/api-client";
import { getLocalTodayIso } from "@/lib/date-utils";
import {
  createHoliday,
  createKioskDevice,
  deleteHoliday,
  deleteSchedule,
  listAttendance,
  listEmployees,
  listHolidays,
  listKioskDevices,
  listSchedules,
  listShiftTemplates,
  revokeKioskDevice,
  updateHoliday,
  upsertSchedule,
  type AttendanceLogDto,
  type EmployeeScheduleDto,
  type PublicHolidayDto,
} from "@/lib/hr-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { AttendanceDetailDrawer } from "./HrDetailDrawers";
import { HrPageShell } from "./HrSubNav";

type AttRow = AttendanceLogDto & Record<string, unknown>;
type SchedRow = EmployeeScheduleDto & Record<string, unknown>;
interface OutletOpt { id: string; name: string; code: string }

function addDaysIso(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function AttendanceHub() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const [tab, setTab] = useState<"roster" | "logs" | "kiosk" | "holidays">("roster");
  const [dateFrom, setDateFrom] = useState(() => getLocalTodayIso());
  const [dateTo, setDateTo] = useState(() => addDaysIso(getLocalTodayIso(), 6));
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const [empId, setEmpId] = useState("");
  const [outletId, setOutletId] = useState("");
  const [shiftId, setShiftId] = useState("");
  const [workDate, setWorkDate] = useState(() => getLocalTodayIso());
  const [editSched, setEditSched] = useState<EmployeeScheduleDto | null>(null);
  const [editSchedOutlet, setEditSchedOutlet] = useState("");
  const [editSchedNotes, setEditSchedNotes] = useState("");
  const [delSched, setDelSched] = useState<EmployeeScheduleDto | null>(null);
  const [detailLog, setDetailLog] = useState<AttendanceLogDto | null>(null);

  const [devOutletId, setDevOutletId] = useState("");
  const [devName, setDevName] = useState("");
  const [tokenOnce, setTokenOnce] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<{ id: string; name: string } | null>(null);

  const [holDate, setHolDate] = useState(() => getLocalTodayIso());
  const [holName, setHolName] = useState("");
  const [editHol, setEditHol] = useState<PublicHolidayDto | null>(null);
  const [editHolDate, setEditHolDate] = useState("");
  const [editHolName, setEditHolName] = useState("");
  const [delHol, setDelHol] = useState<PublicHolidayDto | null>(null);

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const canManage = activeRole === "OWNER" || activeRole === "HR_ADMIN" || activeRole === "ADMIN_OUTLET";
  const canSeeEmps = activeRole === "OWNER" || activeRole === "HR_ADMIN";

  const outQ = useQuery({ queryKey: ["hr", "outlets", activeTenantId], queryFn: () => tenantRequest<OutletOpt[]>("/outlets?per_page=100", { method: "GET" }, auth), enabled: Boolean(accessToken && activeTenantId && canManage) });
  const empQ = useQuery({ queryKey: ["hr", "employees-opts", activeTenantId], queryFn: () => listEmployees(auth, { page: 1, per_page: 100, status: "ACTIVE" }), enabled: Boolean(accessToken && activeTenantId && canSeeEmps) });
  const shiftQ = useQuery({ queryKey: ["hr", "shifts", activeTenantId], queryFn: () => listShiftTemplates(auth), enabled: Boolean(accessToken && activeTenantId && canManage) });
  const schedQ = useQuery({ queryKey: ["hr", "schedules", activeTenantId, activeOutletId ?? "all", dateFrom, dateTo], queryFn: () => listSchedules(auth, dateFrom, dateTo, outletIdParam), enabled: Boolean(accessToken && activeTenantId && canManage && tab === "roster") });
  const logQ = useQuery({ queryKey: ["hr", "attendance", activeTenantId, activeOutletId ?? "all", dateFrom, dateTo], queryFn: () => listAttendance(auth, dateFrom, dateTo, outletIdParam), enabled: Boolean(accessToken && activeTenantId && canManage && tab === "logs") });
  const devQ = useQuery({ queryKey: ["hr", "kiosk-devices", activeTenantId, activeOutletId ?? "all"], queryFn: () => listKioskDevices(auth, outletIdParam), enabled: Boolean(accessToken && activeTenantId && canManage && tab === "kiosk") });
  const holQ = useQuery({ queryKey: ["hr", "holidays", activeTenantId], queryFn: () => listHolidays(auth, new Date().getFullYear()), enabled: Boolean(accessToken && activeTenantId && canManage && tab === "holidays") });

  const addSched = useMutation({
    mutationFn: () => upsertSchedule(auth, { employee_id: empId, outlet_id: outletId, shift_template_id: shiftId, work_date: workDate }),
    onSuccess: () => { setFeedback({ kind: "success", text: "Jadwal shift disimpan." }); void qc.invalidateQueries({ queryKey: ["hr", "schedules"] }); },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan jadwal." }),
  });

  const patchSched = useMutation({
    mutationFn: () => upsertSchedule(auth, { employee_id: editSched!.employee_id, outlet_id: editSchedOutlet, shift_template_id: editSched!.shift_template_id, work_date: editSched!.work_date, notes: editSchedNotes.trim() || undefined }),
    onSuccess: () => { setEditSched(null); setFeedback({ kind: "success", text: "Jadwal shift diperbarui." }); void qc.invalidateQueries({ queryKey: ["hr", "schedules"] }); },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memperbarui jadwal." }),
  });

  const rmSched = useMutation({
    mutationFn: (id: string) => deleteSchedule(auth, id),
    onSuccess: () => { setDelSched(null); setFeedback({ kind: "success", text: "Jadwal shift dihapus." }); void qc.invalidateQueries({ queryKey: ["hr", "schedules"] }); },
    onError: (e) => { setDelSched(null); setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus jadwal." }); },
  });

  const addDev = useMutation({
    mutationFn: () => createKioskDevice(auth, { outlet_id: devOutletId, device_name: devName.trim() }),
    onSuccess: (res) => { setDevName(""); setTokenOnce(res.data.kiosk_token_once); setFeedback({ kind: "success", text: "Perangkat kiosk dibuat. Salin token sekarang (hanya tampil 1×)." }); void qc.invalidateQueries({ queryKey: ["hr", "kiosk-devices"] }); },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membuat perangkat kiosk." }),
  });

  const revokeMut = useMutation({
    mutationFn: (id: string) => revokeKioskDevice(auth, id),
    onSuccess: () => { setRevokeTarget(null); setFeedback({ kind: "success", text: "Token perangkat kiosk dicabut." }); void qc.invalidateQueries({ queryKey: ["hr", "kiosk-devices"] }); },
    onError: (e) => { setRevokeTarget(null); setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mencabut perangkat." }); },
  });

  const addHol = useMutation({
    mutationFn: () => createHoliday(auth, { holiday_date: holDate, name: holName.trim() }),
    onSuccess: () => { setHolName(""); setFeedback({ kind: "success", text: "Hari libur tenant ditambahkan." }); void qc.invalidateQueries({ queryKey: ["hr", "holidays"] }); },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menambah hari libur." }),
  });

  const patchHol = useMutation({
    mutationFn: () => updateHoliday(auth, editHol!.id, { holiday_date: editHolDate, name: editHolName.trim() }),
    onSuccess: () => { setEditHol(null); setFeedback({ kind: "success", text: "Hari libur tenant diperbarui." }); void qc.invalidateQueries({ queryKey: ["hr", "holidays"] }); },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memperbarui hari libur." }),
  });

  const rmHol = useMutation({
    mutationFn: (id: string) => deleteHoliday(auth, id),
    onSuccess: () => { setDelHol(null); setFeedback({ kind: "success", text: "Hari libur tenant dihapus." }); void qc.invalidateQueries({ queryKey: ["hr", "holidays"] }); },
    onError: (e) => { setDelHol(null); setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus hari libur." }); },
  });

  const schedCols: CraftTableProps<SchedRow>["columns"] = [
    { key: "work_date", label_id: "Tanggal", label_en: "Date", sortable: true },
    { key: "employee_name", label_id: "Karyawan", label_en: "Employee", sortable: true, render: (_v, r) => (<div><p className="text-xs font-bold">{r.employee_name}</p><p className="font-mono text-[11px] text-[var(--text-muted)]">{r.employee_code}</p></div>) },
    { key: "shift_name", label_id: "Shift", label_en: "Shift", render: (_v, r) => (<div className="flex flex-wrap items-center gap-1.5"><span className="text-xs font-semibold">{r.shift_name}</span><span className="font-mono text-[11px] text-[var(--text-muted)]">{r.start_time}–{r.end_time}</span>{r.crosses_midnight ? <StatusBadge label="Lintas Hari" tone="warning" /> : null}</div>) },
  ];

  const logCols: CraftTableProps<AttRow>["columns"] = [
    { key: "shift_work_date", label_id: "Tgl Shift", label_en: "Shift Date", sortable: true },
    { key: "employee_name", label_id: "Karyawan", label_en: "Employee", sortable: true, render: (_v, r) => (<div><p className="text-xs font-bold">{r.employee_name}</p><p className="font-mono text-[11px] text-[var(--text-muted)]">{r.employee_code}</p></div>) },
    { key: "clock_in_at", label_id: "Masuk / Keluar", label_en: "In / Out", render: (_v, r) => (<span className="font-mono text-xs tabular-nums">{r.clock_in_at ? new Date(r.clock_in_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "—"} / {r.clock_out_at ? new Date(r.clock_out_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "—"}</span>) },
    { key: "late_minutes", label_id: "Telat (mnt)", label_en: "Late", align: "right", render: (v) => (<StatusBadge label={`${Number(v)} mnt`} tone={Number(v) > 0 ? "warning" : "success"} />) },
    { key: "source", label_id: "Sumber", label_en: "Source", render: (v) => <StatusBadge label={String(v)} tone="neutral" /> },
  ];

  const outletOpts = (outQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name }));

  return (
    <HrPageShell
      title="Jadwal & Absensi"
      subtitle="Roster 7 hari (mendukung shift lintas hari), log absensi selfie, perangkat kiosk ter-scope outlet, dan hari libur."
      action={<Link href="/hr/kiosk" target="_blank" className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]">Buka Mode Kiosk ↗</Link>}
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <CraftSlidingTabs
        tabs={[
          { id: "roster" as const, label: "Roster 7 Hari" },
          { id: "logs" as const, label: "Log Absensi" },
          { id: "kiosk" as const, label: "Perangkat Kiosk Outlet" },
          { id: "holidays" as const, label: "Hari Libur" },
        ]}
        activeId={tab}
        ariaLabel="Tab Jadwal dan Absensi"
        onChange={setTab}
      />

      {tab === "roster" || tab === "logs" ? (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44 space-y-1 text-xs"><label htmlFor="hr-df" className="block font-semibold text-[var(--text-muted)]">Dari Tanggal</label><CraftDateInput id="hr-df" ariaLabel="Dari Tanggal" value={dateFrom} onChange={setDateFrom} /></div>
          <div className="w-44 space-y-1 text-xs"><label htmlFor="hr-dt" className="block font-semibold text-[var(--text-muted)]">Sampai Tanggal</label><CraftDateInput id="hr-dt" ariaLabel="Sampai Tanggal" value={dateTo} onChange={setDateTo} /></div>
        </div>
      ) : null}

      {outQ.isError ? <ErrorState message={outQ.error.message} onRetry={() => void outQ.refetch()} /> : null}
      {empQ.isError ? <ErrorState message={empQ.error.message} onRetry={() => void empQ.refetch()} /> : null}
      {shiftQ.isError ? <ErrorState message={shiftQ.error.message} onRetry={() => void shiftQ.refetch()} /> : null}

      {tab === "roster" ? (
        <div className="space-y-4">
          {canSeeEmps ? (
            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--text)]">Tetapkan Jadwal Shift</h2>
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); addSched.mutate(); }} className="grid gap-3 md:grid-cols-5 md:items-end">
                <CraftSelect id="sc-emp" label="Karyawan" value={empId} onChange={setEmpId} placeholder="Pilih Karyawan" options={(empQ.data?.data ?? []).map((e) => ({ value: e.id, label: `${e.employee_code} — ${e.full_name}` }))} />
                <CraftSelect id="sc-out" label="Outlet" value={outletId} onChange={setOutletId} placeholder="Pilih Outlet" options={outletOpts} />
                <CraftSelect id="sc-sh" label="Shift" value={shiftId} onChange={setShiftId} placeholder="Pilih Shift" options={(shiftQ.data?.data ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.start_time}-${s.end_time})` }))} />
                <div className="space-y-1 text-xs"><label htmlFor="sc-dt" className="block font-semibold text-[var(--text-muted)]">Tanggal Shift</label><CraftDateInput id="sc-dt" ariaLabel="Tanggal Shift" value={workDate} onChange={setWorkDate} /></div>
                <ActionButton type="submit" disabled={addSched.isPending || !empId || !outletId || !shiftId}>Simpan Jadwal</ActionButton>
              </form>
            </SurfaceCard>
          ) : null}
          {schedQ.isError ? <ErrorState message={schedQ.error.message} onRetry={() => void schedQ.refetch()} /> : null}
          <CraftTable<SchedRow> tableId="hr-roster" tier="enterprise" language="id" data={(schedQ.data?.data ?? []) as SchedRow[]} columns={schedCols} isLoading={schedQ.isLoading} searchPlaceholder="Cari karyawan atau shift..." emptyMessage="Belum ada jadwal pada rentang ini." enableRowDuplicate={false} enableAuditDrawer={false} onRefresh={() => void schedQ.refetch()} actions={(r) => <RowActions onEdit={() => { setEditSched(r); setEditSchedOutlet(r.outlet_id); setEditSchedNotes(r.notes ?? ""); }} editLabel={`Ubah jadwal ${r.employee_name}`} onDelete={() => setDelSched(r)} deleteLabel={`Hapus jadwal ${r.employee_name}`} />} />
        </div>
      ) : null}

      {tab === "logs" ? (
        <div className="space-y-4">
          {logQ.isError ? <ErrorState message={logQ.error.message} onRetry={() => void logQ.refetch()} /> : null}
          <CraftTable<AttRow> tableId="hr-attendance-logs" tier="enterprise" language="id" data={(logQ.data?.data ?? []) as AttRow[]} columns={logCols} isLoading={logQ.isLoading} searchPlaceholder="Cari karyawan..." emptyMessage="Belum ada log absensi pada rentang ini." enableExport exportFilename="craftelist-attendance" enableRowDuplicate={false} enableAuditDrawer={false} onRowClick={(r) => setDetailLog(r)} onRefresh={() => void logQ.refetch()} actions={(r) => <RowActions onView={() => setDetailLog(r)} viewLabel={`Lihat selfie & detail ${r.employee_name}`} />} />
        </div>
      ) : null}

      {tab === "kiosk" ? (
        <div className="space-y-4">
          <SurfaceCard className="space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)]">Daftarkan Perangkat Kiosk Outlet</h2>
            <p className="text-xs text-[var(--text-muted)]">Token kiosk terikat ketat hanya ke 1 outlet, nol akses ke POS/keuangan/PII karyawan lain, dan bisa dicabut kapan saja.</p>
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); addDev.mutate(); }} className="grid gap-3 md:grid-cols-3 md:items-end">
              <CraftSelect id="kd-out" label="Outlet" value={devOutletId} onChange={setDevOutletId} placeholder="Pilih Outlet" options={outletOpts} />
              <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Nama Perangkat</span><input required value={devName} onChange={(e) => setDevName(e.target.value)} placeholder="Tablet Absen Dapur" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" /></label>
              <ActionButton type="submit" disabled={addDev.isPending || !devOutletId}>Buat Perangkat &amp; Token</ActionButton>
            </form>
            {tokenOnce ? <div className="rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 p-3 text-xs"><p className="font-bold text-[var(--text)]">Salin Token Kiosk Sekarang (hanya tampil 1×):</p><p className="mt-1 break-all font-mono text-[11px] text-[var(--primary)]">{tokenOnce}</p></div> : null}
          </SurfaceCard>
          {devQ.isError ? <ErrorState message={devQ.error.message} onRetry={() => void devQ.refetch()} /> : null}
          <div className="grid gap-3 md:grid-cols-2">
            {(devQ.data?.data ?? []).map((d) => (
              <SurfaceCard key={d.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2"><h3 className="truncate text-sm font-bold">{d.device_name}</h3><StatusBadge label={d.is_active && !d.revoked_at ? "Aktif" : "Dicabut"} tone={d.is_active && !d.revoked_at ? "success" : "danger"} /></div>
                  <p className="text-xs text-[var(--text-muted)]">{d.outlet_name ?? "-"} · Terakhir aktif: {d.last_seen_at ? new Date(d.last_seen_at).toLocaleString("id-ID") : "Belum pernah"}</p>
                </div>
                {d.is_active && !d.revoked_at ? <ActionButton variant="secondary" onClick={() => setRevokeTarget({ id: d.id, name: d.device_name })}>Cabut</ActionButton> : null}
              </SurfaceCard>
            ))}
          </div>
        </div>
      ) : null}

      {tab === "holidays" ? (
        <div className="space-y-4">
          <SurfaceCard className="space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)]">Tambah Hari Libur Khusus Tenant</h2>
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); addHol.mutate(); }} className="grid gap-3 md:grid-cols-[200px_minmax(0,1fr)_auto] md:items-end">
              <div className="space-y-1 text-xs"><label htmlFor="hol-dt" className="block font-semibold text-[var(--text-muted)]">Tanggal</label><CraftDateInput id="hol-dt" ariaLabel="Tanggal Hari Libur" value={holDate} onChange={setHolDate} /></div>
              <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Nama Hari Libur</span><input required value={holName} onChange={(e) => setHolName(e.target.value)} placeholder="Contoh: Libur Stock Opname Tahunan" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" /></label>
              <ActionButton type="submit" disabled={addHol.isPending}>Tambah</ActionButton>
            </form>
          </SurfaceCard>
          {holQ.isError ? <ErrorState message={holQ.error.message} onRetry={() => void holQ.refetch()} /> : null}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(holQ.data?.data ?? []).map((h) => (
              <SurfaceCard key={h.id} className="flex items-center justify-between gap-2 text-xs">
                <div><p className="font-bold text-[var(--text)]">{h.name}</p><p className="font-mono text-[var(--text-muted)]">{h.holiday_date}</p></div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={h.is_national ? "Nasional" : "Tenant"} tone={h.is_national ? "info" : "neutral"} />
                  {!h.is_national && canSeeEmps ? (
                    <RowActions
                      onEdit={() => { setEditHol(h); setEditHolDate(h.holiday_date); setEditHolName(h.name); }}
                      editLabel={`Edit ${h.name}`}
                      onDelete={() => setDelHol(h)}
                      deleteLabel={`Hapus ${h.name}`}
                    />
                  ) : null}
                </div>
              </SurfaceCard>
            ))}
          </div>
        </div>
      ) : null}

      <AttendanceDetailDrawer auth={auth} log={detailLog} onClose={() => setDetailLog(null)} />

      <DetailDrawer open={Boolean(editSched)} onClose={() => setEditSched(null)} maxWidthClass="max-w-md" title={editSched ? `Ubah Jadwal ${editSched.employee_name}` : "Ubah Jadwal"} subtitle={editSched ? `${editSched.shift_name} · ${editSched.work_date}` : undefined}>
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); patchSched.mutate(); }} className="space-y-3">
          <CraftSelect id="ed-sc-out" label="Outlet Penugasan" value={editSchedOutlet} onChange={setEditSchedOutlet} options={outletOpts} />
          <label className="block space-y-1 text-xs font-semibold"><span>Catatan</span><input value={editSchedNotes} onChange={(e) => setEditSchedNotes(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-normal" /></label>
          <div className="flex justify-end gap-2"><ActionButton type="button" variant="secondary" onClick={() => setEditSched(null)}>Batal</ActionButton><ActionButton type="submit" disabled={patchSched.isPending}>Simpan</ActionButton></div>
        </form>
      </DetailDrawer>

      <DetailDrawer open={Boolean(editHol)} onClose={() => setEditHol(null)} maxWidthClass="max-w-md" title="Edit Hari Libur Tenant">
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); patchHol.mutate(); }} className="space-y-3">
          <div className="space-y-1 text-xs font-semibold"><label htmlFor="ed-hol-dt" className="block">Tanggal</label><CraftDateInput id="ed-hol-dt" value={editHolDate} onChange={setEditHolDate} allowClear={false} required /></div>
          <label className="block space-y-1 text-xs font-semibold"><span>Nama Hari Libur</span><input required value={editHolName} onChange={(e) => setEditHolName(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-normal" /></label>
          <div className="flex justify-end gap-2"><ActionButton type="button" variant="secondary" onClick={() => setEditHol(null)}>Batal</ActionButton><ActionButton type="submit" disabled={patchHol.isPending}>Simpan</ActionButton></div>
        </form>
      </DetailDrawer>

      <ConfirmDialog open={Boolean(delSched)} title="Hapus Jadwal Shift?" description={delSched ? `Jadwal ${delSched.employee_name} pada ${delSched.work_date} akan dihapus bila belum ada log absensi.` : ""} confirmLabel="Ya, Hapus" danger loading={rmSched.isPending} onCancel={() => setDelSched(null)} onConfirm={() => delSched && rmSched.mutate(delSched.id)} />
      <ConfirmDialog open={Boolean(delHol)} title="Hapus Hari Libur Tenant?" description={delHol ? `Hari libur "${delHol.name}" akan dihapus permanen.` : ""} confirmLabel="Ya, Hapus" danger loading={rmHol.isPending} onCancel={() => setDelHol(null)} onConfirm={() => delHol && rmHol.mutate(delHol.id)} />
      <ConfirmDialog open={Boolean(revokeTarget)} title="Cabut Token Perangkat Kiosk?" description={revokeTarget ? `Perangkat "${revokeTarget.name}" langsung kehilangan akses ke mode kiosk absensi.` : ""} confirmLabel="Ya, Cabut" loading={revokeMut.isPending} onCancel={() => setRevokeTarget(null)} onConfirm={() => revokeTarget && revokeMut.mutate(revokeTarget.id)} />
    </HrPageShell>
  );
}
