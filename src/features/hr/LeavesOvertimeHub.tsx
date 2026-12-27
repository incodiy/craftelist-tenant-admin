"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
  CraftSlidingTabs,
  ErrorState,
  RowActions,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { getLocalTodayIso } from "@/lib/date-utils";
import { listEmployees } from "@/lib/hr-api";
import {
  createLeaveRequest,
  createLeaveType,
  createOvertimeRequest,
  decideLeaveRequest,
  decideOvertimeRequest,
  deleteLeaveType,
  listLeaveRequests,
  listLeaveTypes,
  listOvertimeRequests,
  updateLeaveType,
  type LeaveRequestDto,
  type LeaveTypeDto,
  type OvertimeRequestDto,
} from "@/lib/hr-full-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { LeaveDetailDrawer, OvertimeDetailDrawer } from "./HrDetailDrawers";
import { LeaveTypeEditModal } from "./HrMasterEditModals";
import { HrPageShell } from "./HrSubNav";

type LeaveRow = LeaveRequestDto & Record<string, unknown>;
type OtRow = OvertimeRequestDto & Record<string, unknown>;

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  APPROVED: "success",
  PENDING: "warning",
  REJECTED: "danger",
  CANCELLED: "neutral",
};

export function LeavesOvertimeHub() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const [tab, setTab] = useState<"leave" | "overtime" | "types">("leave");
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const [empId, setEmpId] = useState("");
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [startDate, setStartDate] = useState(() => getLocalTodayIso());
  const [endDate, setEndDate] = useState(() => getLocalTodayIso());
  const [totalDays, setTotalDays] = useState("1");
  const [reason, setReason] = useState("");

  const [otEmpId, setOtEmpId] = useState("");
  const [otDate, setOtDate] = useState(() => getLocalTodayIso());
  const [otHours, setOtHours] = useState("2");
  const [otMult, setOtMult] = useState("1.5");
  const [otNotes, setOtNotes] = useState("");

  const [ltCode, setLtCode] = useState("");
  const [ltName, setLtName] = useState("");
  const [ltQuota, setLtQuota] = useState("12");
  const [ltPaid, setLtPaid] = useState(true);
  const [viewLeave, setViewLeave] = useState<LeaveRequestDto | null>(null);
  const [viewOt, setViewOt] = useState<OvertimeRequestDto | null>(null);
  const [editType, setEditType] = useState<LeaveTypeDto | null>(null);
  const [delType, setDelType] = useState<LeaveTypeDto | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const canDecide = activeRole === "OWNER" || activeRole === "HR_ADMIN";

  const empQ = useQuery({
    queryKey: ["hr", "employees-opts", activeTenantId],
    queryFn: () => listEmployees(auth, { page: 1, per_page: 100, status: "ACTIVE" }),
    enabled: Boolean(accessToken && activeTenantId && canDecide),
  });
  const typesQ = useQuery({
    queryKey: ["hr", "leave-types", activeTenantId],
    queryFn: () => listLeaveTypes(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const leaveQ = useQuery({
    queryKey: ["hr", "leave-requests", activeTenantId],
    queryFn: () => listLeaveRequests(auth),
    enabled: Boolean(accessToken && activeTenantId && tab === "leave"),
  });
  const otQ = useQuery({
    queryKey: ["hr", "overtime-requests", activeTenantId],
    queryFn: () => listOvertimeRequests(auth),
    enabled: Boolean(accessToken && activeTenantId && tab === "overtime"),
  });

  const addLeave = useMutation({
    mutationFn: () =>
      createLeaveRequest(auth, {
        employee_id: empId,
        leave_type_id: leaveTypeId,
        start_date: startDate,
        end_date: endDate,
        total_days: totalDays,
        reason: reason.trim() || undefined,
      }),
    onSuccess: () => {
      setReason("");
      setFeedback({ kind: "success", text: "Pengajuan cuti dikirim." });
      void qc.invalidateQueries({ queryKey: ["hr", "leave-requests"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mengirim cuti." }),
  });

  const decLeave = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "APPROVED" | "REJECTED" }) =>
      decideLeaveRequest(auth, id, status),
    onSuccess: () => {
      setFeedback({ kind: "success", text: "Keputusan cuti disimpan." });
      void qc.invalidateQueries({ queryKey: ["hr", "leave-requests"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memproses cuti." }),
  });

  const addOt = useMutation({
    mutationFn: () =>
      createOvertimeRequest(auth, {
        employee_id: otEmpId,
        work_date: otDate,
        hours: otHours,
        multiplier: otMult,
        notes: otNotes.trim() || undefined,
      }),
    onSuccess: () => {
      setOtNotes("");
      setFeedback({ kind: "success", text: "Pengajuan lembur dikirim." });
      void qc.invalidateQueries({ queryKey: ["hr", "overtime-requests"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mengirim lembur." }),
  });

  const decOt = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "APPROVED" | "REJECTED" }) =>
      decideOvertimeRequest(auth, id, status),
    onSuccess: () => {
      setFeedback({ kind: "success", text: "Keputusan lembur disimpan." });
      void qc.invalidateQueries({ queryKey: ["hr", "overtime-requests"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memproses lembur." }),
  });

  const addType = useMutation({
    mutationFn: () =>
      createLeaveType(auth, {
        code: ltCode.trim(),
        name: ltName.trim(),
        is_paid: ltPaid,
        annual_quota_days: Number(ltQuota) || 0,
      }),
    onSuccess: () => {
      setLtCode("");
      setLtName("");
      setFeedback({ kind: "success", text: "Jenis cuti ditambahkan." });
      void qc.invalidateQueries({ queryKey: ["hr", "leave-types"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menambah jenis cuti." }),
  });

  const updType = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { name: string; is_paid: boolean; annual_quota_days: number; is_active: boolean } }) =>
      updateLeaveType(auth, id, body),
    onSuccess: () => {
      setEditType(null);
      setFeedback({ kind: "success", text: "Jenis cuti diperbarui." });
      void qc.invalidateQueries({ queryKey: ["hr", "leave-types"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memperbarui jenis cuti." }),
  });

  const rmType = useMutation({
    mutationFn: (id: string) => deleteLeaveType(auth, id),
    onSuccess: () => {
      setDelType(null);
      setFeedback({ kind: "success", text: "Jenis cuti dihapus." });
      void qc.invalidateQueries({ queryKey: ["hr", "leave-types"] });
    },
    onError: (e) => {
      setDelType(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus jenis cuti." });
    },
  });

  const leaveCols: CraftTableProps<LeaveRow>["columns"] = [
    { key: "employee_name", label_id: "Karyawan", label_en: "Employee", sortable: true, render: (_v, r) => (<div><p className="text-xs font-bold">{r.employee_name}</p><p className="font-mono text-[11px] text-[var(--text-muted)]">{r.employee_code}</p></div>) },
    { key: "leave_type_name", label_id: "Jenis Cuti", label_en: "Type" },
    { key: "start_date", label_id: "Tanggal", label_en: "Dates", render: (_v, r) => <span className="font-mono text-xs tabular-nums">{r.start_date} s/d {r.end_date} ({r.total_days} hr)</span> },
    { key: "status", label_id: "Status", label_en: "Status", render: (v) => <StatusBadge label={String(v)} tone={STATUS_TONE[String(v)] ?? "neutral"} dot /> },
  ];

  const otCols: CraftTableProps<OtRow>["columns"] = [
    { key: "work_date", label_id: "Tanggal", label_en: "Date", sortable: true },
    { key: "employee_name", label_id: "Karyawan", label_en: "Employee", render: (_v, r) => (<div><p className="text-xs font-bold">{r.employee_name}</p><p className="font-mono text-[11px] text-[var(--text-muted)]">{r.employee_code}</p></div>) },
    { key: "hours", label_id: "Durasi & Pengali", label_en: "Hours", render: (_v, r) => <span className="font-mono text-xs tabular-nums">{r.hours} jam × {r.multiplier}x</span> },
    { key: "status", label_id: "Status", label_en: "Status", render: (v) => <StatusBadge label={String(v)} tone={STATUS_TONE[String(v)] ?? "neutral"} dot /> },
  ];

  const inputCls = "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm";
  const empOpts = (empQ.data?.data ?? []).map((e) => ({ value: e.id, label: `${e.employee_code} — ${e.full_name}` }));

  return (
    <HrPageShell
      title="Cuti & Lembur"
      subtitle="Alur persetujuan cuti dan lembur (dihitung otomatis ke payroll dengan rumus 1/173 PP 35/2021)."
      requiredTier="FULL"
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <CraftSlidingTabs
        tabs={[
          { id: "leave" as const, label: "Pengajuan Cuti" },
          { id: "overtime" as const, label: "Lembur" },
          { id: "types" as const, label: "Master Jenis Cuti" },
        ]}
        activeId={tab}
        ariaLabel="Tab Cuti dan Lembur"
        onChange={setTab}
      />

      {empQ.isError ? <ErrorState message={empQ.error.message} onRetry={() => void empQ.refetch()} /> : null}
      {typesQ.isError ? <ErrorState message={typesQ.error.message} onRetry={() => void typesQ.refetch()} /> : null}

      {tab === "leave" ? (
        <div className="space-y-4">
          {canDecide ? (
            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold">Ajukan Cuti Baru</h2>
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); addLeave.mutate(); }} className="grid gap-3 md:grid-cols-6 md:items-end">
                <CraftSelect id="lv-emp" label="Karyawan" value={empId} onChange={setEmpId} placeholder="Pilih Karyawan" options={empOpts} />
                <CraftSelect id="lv-type" label="Jenis Cuti" value={leaveTypeId} onChange={setLeaveTypeId} placeholder="Pilih Jenis" options={(typesQ.data?.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
                <div className="space-y-1 text-xs"><label htmlFor="lv-s" className="block font-semibold text-[var(--text-muted)]">Mulai</label><CraftDateInput id="lv-s" value={startDate} onChange={setStartDate} /></div>
                <div className="space-y-1 text-xs"><label htmlFor="lv-e" className="block font-semibold text-[var(--text-muted)]">Selesai</label><CraftDateInput id="lv-e" value={endDate} onChange={setEndDate} /></div>
                <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Hari</span><input type="number" step="0.5" min="0.5" value={totalDays} onChange={(e) => setTotalDays(e.target.value)} className={`${inputCls} font-mono tabular-nums`} /></label>
                <ActionButton type="submit" disabled={addLeave.isPending || !empId || !leaveTypeId}>Ajukan</ActionButton>
              </form>
            </SurfaceCard>
          ) : null}
          {leaveQ.isError ? <ErrorState message={leaveQ.error.message} onRetry={() => void leaveQ.refetch()} /> : null}
          <CraftTable<LeaveRow>
            tableId="hr-leave-requests"
            tier="enterprise"
            language="id"
            data={(leaveQ.data?.data ?? []) as LeaveRow[]}
            columns={leaveCols}
            isLoading={leaveQ.isLoading}
            emptyMessage="Belum ada pengajuan cuti."
            enableRowDuplicate={false}
            enableAuditDrawer={false}
            onRefresh={() => void leaveQ.refetch()}
            actions={(row) => (
              <RowActions
                onView={() => setViewLeave(row)}
                viewLabel={`Detail cuti ${row.employee_name}`}
                primaryAction={
                  canDecide && row.status === "PENDING" ? (
                    <div className="flex gap-1">
                      <ActionButton variant="secondary" onClick={() => decLeave.mutate({ id: row.id, status: "APPROVED" })}>Setuju</ActionButton>
                      <ActionButton variant="ghost" onClick={() => decLeave.mutate({ id: row.id, status: "REJECTED" })}>Tolak</ActionButton>
                    </div>
                  ) : undefined
                }
              />
            )}
          />
        </div>
      ) : null}

      {tab === "overtime" ? (
        <div className="space-y-4">
          {canDecide ? (
            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold">Catat Lembur Baru</h2>
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); addOt.mutate(); }} className="grid gap-3 md:grid-cols-6 md:items-end">
                <CraftSelect id="ot-emp" label="Karyawan" value={otEmpId} onChange={setOtEmpId} placeholder="Pilih Karyawan" options={empOpts} />
                <div className="space-y-1 text-xs"><label htmlFor="ot-d" className="block font-semibold text-[var(--text-muted)]">Tanggal</label><CraftDateInput id="ot-d" value={otDate} onChange={setOtDate} /></div>
                <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Jam</span><input type="number" step="0.5" min="0.5" value={otHours} onChange={(e) => setOtHours(e.target.value)} className={`${inputCls} font-mono tabular-nums`} /></label>
                <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Pengali</span><input type="number" step="0.5" min="1" value={otMult} onChange={(e) => setOtMult(e.target.value)} className={`${inputCls} font-mono tabular-nums`} /></label>
                <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Catatan</span><input value={otNotes} onChange={(e) => setOtNotes(e.target.value)} placeholder="Opsional" className={inputCls} /></label>
                <ActionButton type="submit" disabled={addOt.isPending || !otEmpId}>Simpan</ActionButton>
              </form>
            </SurfaceCard>
          ) : null}
          {otQ.isError ? <ErrorState message={otQ.error.message} onRetry={() => void otQ.refetch()} /> : null}
          <CraftTable<OtRow>
            tableId="hr-overtime-requests"
            tier="enterprise"
            language="id"
            data={(otQ.data?.data ?? []) as OtRow[]}
            columns={otCols}
            isLoading={otQ.isLoading}
            emptyMessage="Belum ada pengajuan lembur."
            enableRowDuplicate={false}
            enableAuditDrawer={false}
            onRefresh={() => void otQ.refetch()}
            actions={(row) => (
              <RowActions
                onView={() => setViewOt(row)}
                viewLabel={`Detail lembur ${row.employee_name}`}
                primaryAction={
                  canDecide && row.status === "PENDING" ? (
                    <div className="flex gap-1">
                      <ActionButton variant="secondary" onClick={() => decOt.mutate({ id: row.id, status: "APPROVED" })}>Setuju</ActionButton>
                      <ActionButton variant="ghost" onClick={() => decOt.mutate({ id: row.id, status: "REJECTED" })}>Tolak</ActionButton>
                    </div>
                  ) : undefined
                }
              />
            )}
          />
        </div>
      ) : null}

      {tab === "types" ? (
        <div className="space-y-4">
          {canDecide ? (
            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold">Tambah Jenis Cuti</h2>
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); addType.mutate(); }} className="grid gap-3 md:grid-cols-5 md:items-end">
                <input required placeholder="Kode (ANNUAL)" value={ltCode} onChange={(e) => setLtCode(e.target.value)} className={`${inputCls} font-mono uppercase`} />
                <input required placeholder="Nama Jenis Cuti" value={ltName} onChange={(e) => setLtName(e.target.value)} className={inputCls} />
                <input type="number" min="0" value={ltQuota} onChange={(e) => setLtQuota(e.target.value)} placeholder="Kuota / tahun" className={`${inputCls} font-mono tabular-nums`} />
                <label className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] px-3 text-xs"><input type="checkbox" checked={ltPaid} onChange={(e) => setLtPaid(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />Berbayar (Paid)</label>
                <ActionButton type="submit" disabled={addType.isPending}>Tambah</ActionButton>
              </form>
            </SurfaceCard>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(typesQ.data?.data ?? []).map((t) => (
              <SurfaceCard key={t.id} className="flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-bold text-[var(--text)]">{t.name}</p>
                    <StatusBadge label={t.is_paid ? "Paid" : "Unpaid"} tone={t.is_paid ? "success" : "neutral"} />
                  </div>
                  <p className="mt-0.5 font-mono text-[var(--text-muted)]">{t.code} · Kuota {t.annual_quota_days} hr/thn</p>
                </div>
                {canDecide ? (
                  <RowActions
                    onEdit={() => setEditType(t)}
                    editLabel={`Edit ${t.name}`}
                    onDelete={() => setDelType(t)}
                    deleteLabel={`Hapus ${t.name}`}
                  />
                ) : null}
              </SurfaceCard>
            ))}
          </div>
        </div>
      ) : null}

      <LeaveDetailDrawer item={viewLeave} onClose={() => setViewLeave(null)} />
      <OvertimeDetailDrawer item={viewOt} onClose={() => setViewOt(null)} />
      <LeaveTypeEditModal
        item={editType}
        saving={updType.isPending}
        onClose={() => setEditType(null)}
        onSave={(id, body) => updType.mutate({ id, body })}
      />
      <ConfirmDialog
        open={Boolean(delType)}
        title="Hapus Jenis Cuti?"
        description={delType ? `Jenis cuti "${delType.name}" akan dihapus bila belum pernah dipakai pada pengajuan cuti.` : ""}
        confirmLabel="Ya, Hapus"
        danger
        loading={rmType.isPending}
        onCancel={() => setDelType(null)}
        onConfirm={() => delType && rmType.mutate(delType.id)}
      />
    </HrPageShell>
  );
}
