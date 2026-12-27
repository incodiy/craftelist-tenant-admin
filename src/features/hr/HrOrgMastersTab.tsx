"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  ErrorState,
  RowActions,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import {
  createDepartment,
  createPosition,
  deleteDepartment,
  deletePosition,
  deleteShiftTemplate,
  listDepartments,
  listPositions,
  listShiftTemplates,
  updateDepartment,
  updatePosition,
  type DepartmentDto,
  type JobPositionDto,
  type WorkShiftTemplateDto,
} from "@/lib/hr-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { DepartmentEditModal, PositionEditModal } from "./HrMasterEditModals";

export function HrOrgMastersTab() {
  const qc = useQueryClient();
  const accessToken = useTenantContextStore((s) => s.accessToken);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [deptCode, setDeptCode] = useState("");
  const [deptName, setDeptName] = useState("");
  const [posDeptId, setPosDeptId] = useState("");
  const [posCode, setPosCode] = useState("");
  const [posName, setPosName] = useState("");
  const [editDept, setEditDept] = useState<DepartmentDto | null>(null);
  const [delDept, setDelDept] = useState<DepartmentDto | null>(null);
  const [editPos, setEditPos] = useState<JobPositionDto | null>(null);
  const [delPos, setDelPos] = useState<JobPositionDto | null>(null);
  const [delShift, setDelShift] = useState<WorkShiftTemplateDto | null>(null);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const deptQ = useQuery({
    queryKey: ["hr", "departments", activeTenantId],
    queryFn: () => listDepartments(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const posQ = useQuery({
    queryKey: ["hr", "positions", activeTenantId],
    queryFn: () => listPositions(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const shiftQ = useQuery({
    queryKey: ["hr", "shifts", activeTenantId],
    queryFn: () => listShiftTemplates(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const addDept = useMutation({
    mutationFn: () => createDepartment(auth, { code: deptCode.trim(), name: deptName.trim() }),
    onSuccess: () => {
      setDeptCode("");
      setDeptName("");
      setFeedback({ kind: "success", text: "Departemen ditambahkan." });
      void qc.invalidateQueries({ queryKey: ["hr", "departments"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menambah departemen." }),
  });

  const rmDept = useMutation({
    mutationFn: (id: string) => deleteDepartment(auth, id),
    onSuccess: () => {
      setDelDept(null);
      setFeedback({ kind: "success", text: "Departemen dihapus." });
      void qc.invalidateQueries({ queryKey: ["hr", "departments"] });
    },
    onError: (e) => {
      setDelDept(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus departemen." });
    },
  });

  const addPos = useMutation({
    mutationFn: () => createPosition(auth, { department_id: posDeptId, code: posCode.trim(), name: posName.trim() }),
    onSuccess: () => {
      setPosCode("");
      setPosName("");
      setFeedback({ kind: "success", text: "Jabatan ditambahkan." });
      void qc.invalidateQueries({ queryKey: ["hr", "positions"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menambah jabatan." }),
  });

  const updDept = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { name: string; is_active: boolean } }) =>
      updateDepartment(auth, id, body),
    onSuccess: () => {
      setEditDept(null);
      setFeedback({ kind: "success", text: "Departemen diperbarui." });
      void qc.invalidateQueries({ queryKey: ["hr", "departments"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memperbarui departemen." }),
  });

  const updPos = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { department_id: string; name: string; is_active: boolean } }) =>
      updatePosition(auth, id, body),
    onSuccess: () => {
      setEditPos(null);
      setFeedback({ kind: "success", text: "Jabatan diperbarui." });
      void qc.invalidateQueries({ queryKey: ["hr", "positions"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memperbarui jabatan." }),
  });

  const rmPos = useMutation({
    mutationFn: (id: string) => deletePosition(auth, id),
    onSuccess: () => {
      setDelPos(null);
      setFeedback({ kind: "success", text: "Jabatan dihapus." });
      void qc.invalidateQueries({ queryKey: ["hr", "positions"] });
    },
    onError: (e) => {
      setDelPos(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus jabatan." });
    },
  });

  const rmShift = useMutation({
    mutationFn: (id: string) => deleteShiftTemplate(auth, id),
    onSuccess: () => {
      setDelShift(null);
      setFeedback({ kind: "success", text: "Template shift dihapus." });
      void qc.invalidateQueries({ queryKey: ["hr", "shifts"] });
    },
    onError: (e) => {
      setDelShift(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus template shift." });
    },
  });

  const inputCls =
    "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]";

  return (
    <div className="space-y-4">
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid gap-4 lg:grid-cols-2">
        <SurfaceCard className="space-y-3">
          <h2 className="text-sm font-bold text-[var(--text)]">Departemen</h2>
          {deptQ.isError ? <ErrorState message={deptQ.error.message} onRetry={() => void deptQ.refetch()} /> : null}
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              addDept.mutate();
            }}
            className="grid gap-2 sm:grid-cols-[120px_minmax(0,1fr)_auto]"
          >
            <input required placeholder="Kode" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} className={`${inputCls} font-mono uppercase`} />
            <input required placeholder="Nama Departemen" value={deptName} onChange={(e) => setDeptName(e.target.value)} className={inputCls} />
            <ActionButton type="submit" disabled={addDept.isPending}>Tambah</ActionButton>
          </form>
          <div className="divide-y divide-[var(--border)] text-xs">
            {(deptQ.data?.data ?? []).map((d) => (
              <div key={d.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-mono font-semibold text-[var(--primary)]">{d.code}</span>{" "}
                  <span className="text-[var(--text)]">{d.name}</span>
                  {!d.is_active ? <span className="ml-2 text-[10px] text-[var(--text-muted)]">(Nonaktif)</span> : null}
                </div>
                <RowActions
                  onEdit={() => setEditDept(d)}
                  editLabel={`Edit ${d.name}`}
                  onDelete={() => setDelDept(d)}
                  deleteLabel={`Hapus ${d.name}`}
                />
              </div>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="space-y-3">
          <h2 className="text-sm font-bold text-[var(--text)]">Jabatan</h2>
          {posQ.isError ? <ErrorState message={posQ.error.message} onRetry={() => void posQ.refetch()} /> : null}
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (!posDeptId) return;
              addPos.mutate();
            }}
            className="grid gap-2 sm:grid-cols-2"
          >
            <CraftSelect
              id="hr-pos-dept"
              value={posDeptId}
              onChange={setPosDeptId}
              placeholder="Pilih Departemen"
              options={(deptQ.data?.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
            />
            <input required placeholder="Kode Jabatan" value={posCode} onChange={(e) => setPosCode(e.target.value)} className={`${inputCls} font-mono uppercase`} />
            <input required placeholder="Nama Jabatan" value={posName} onChange={(e) => setPosName(e.target.value)} className={inputCls} />
            <ActionButton type="submit" disabled={addPos.isPending || !posDeptId}>Tambah Jabatan</ActionButton>
          </form>
          <div className="divide-y divide-[var(--border)] text-xs">
            {(posQ.data?.data ?? []).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-[var(--primary)]">{p.code}</span>{" "}
                  <span className="text-[var(--text)]">{p.name}</span>
                  <StatusBadge label={p.department_name ?? "-"} tone="neutral" />
                </div>
                <RowActions
                  onEdit={() => setEditPos(p)}
                  editLabel={`Edit ${p.name}`}
                  onDelete={() => setDelPos(p)}
                  deleteLabel={`Hapus ${p.name}`}
                />
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>

      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">Template Shift (Mendukung Lintas Tengah Malam)</h2>
            <p className="text-xs text-[var(--text-muted)]">Gunakan halaman 2-kolom untuk menambah atau mengubah jam kerja, toleransi, dan jeda istirahat.</p>
          </div>
          <Link
            href="/hr/shifts/create"
            className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90"
          >
            + Tambah Template Shift
          </Link>
        </div>
        {shiftQ.isError ? <ErrorState message={shiftQ.error.message} onRetry={() => void shiftQ.refetch()} /> : null}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(shiftQ.data?.data ?? []).map((s) => (
            <div key={s.id} className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[var(--text)]">{s.name}</strong>
                  {s.crosses_midnight ? <StatusBadge label="Lintas Hari" tone="warning" /> : <StatusBadge label="Harian" tone="neutral" />}
                </div>
                <p className="mt-1 font-mono tabular-nums text-[var(--text-muted)]">
                  {s.code} · {s.start_time} – {s.end_time} · Toleransi {s.grace_minutes_late} mnt · Istirahat {s.break_minutes} mnt
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2">
                <StatusBadge label={s.is_active ? "Aktif" : "Nonaktif"} tone={s.is_active ? "success" : "neutral"} />
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/hr/shifts/${s.id}/edit`}
                    className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
                  >
                    Edit
                  </Link>
                  <RowActions onDelete={() => setDelShift(s)} deleteLabel={`Hapus ${s.name}`} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </SurfaceCard>

      <DepartmentEditModal
        item={editDept}
        saving={updDept.isPending}
        onClose={() => setEditDept(null)}
        onSave={(id, body) => updDept.mutate({ id, body })}
      />
      <PositionEditModal
        item={editPos}
        departments={deptQ.data?.data ?? []}
        saving={updPos.isPending}
        onClose={() => setEditPos(null)}
        onSave={(id, body) => updPos.mutate({ id, body })}
      />

      <ConfirmDialog
        open={Boolean(delDept)}
        title="Hapus Departemen?"
        description={delDept ? `Departemen "${delDept.name}" akan dinonaktifkan bila tidak memiliki karyawan aktif.` : ""}
        confirmLabel="Ya, Hapus"
        danger
        loading={rmDept.isPending}
        onCancel={() => setDelDept(null)}
        onConfirm={() => delDept && rmDept.mutate(delDept.id)}
      />
      <ConfirmDialog
        open={Boolean(delPos)}
        title="Hapus Jabatan?"
        description={delPos ? `Jabatan "${delPos.name}" akan dinonaktifkan bila tidak memiliki karyawan aktif.` : ""}
        confirmLabel="Ya, Hapus"
        danger
        loading={rmPos.isPending}
        onCancel={() => setDelPos(null)}
        onConfirm={() => delPos && rmPos.mutate(delPos.id)}
      />
      <ConfirmDialog
        open={Boolean(delShift)}
        title="Hapus Template Shift?"
        description={delShift ? `Template shift "${delShift.name}" akan dinonaktifkan bila tidak dipakai jadwal mendatang.` : ""}
        confirmLabel="Ya, Hapus"
        danger
        loading={rmShift.isPending}
        onCancel={() => setDelShift(null)}
        onConfirm={() => delShift && rmShift.mutate(delShift.id)}
      />
    </div>
  );
}
