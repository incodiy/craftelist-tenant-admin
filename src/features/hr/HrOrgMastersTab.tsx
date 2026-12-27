"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  CraftTimeInput,
  ErrorState,
  RowActions,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import {
  createDepartment,
  createPosition,
  createShiftTemplate,
  deleteDepartment,
  listDepartments,
  listPositions,
  listShiftTemplates,
} from "@/lib/hr-api";
import { useTenantContextStore } from "@/stores/tenant-context";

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
  const [shCode, setShCode] = useState("");
  const [shName, setShName] = useState("");
  const [shStart, setShStart] = useState("08:00");
  const [shEnd, setShEnd] = useState("16:00");
  const [shCross, setShCross] = useState(false);
  const [shGrace, setShGrace] = useState("10");
  const [delDept, setDelDept] = useState<{ id: string; name: string } | null>(null);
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

  const addShift = useMutation({
    mutationFn: () =>
      createShiftTemplate(auth, {
        code: shCode.trim(),
        name: shName.trim(),
        start_time: `${shStart}:00`,
        end_time: `${shEnd}:00`,
        crosses_midnight: shCross,
        grace_minutes_late: Number(shGrace) || 0,
        break_minutes: 45,
      }),
    onSuccess: () => {
      setShCode("");
      setShName("");
      setFeedback({ kind: "success", text: "Template shift ditambahkan." });
      void qc.invalidateQueries({ queryKey: ["hr", "shifts"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menambah shift." }),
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
                </div>
                <RowActions onDelete={() => setDelDept({ id: d.id, name: d.name })} />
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
              <div key={p.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-mono font-semibold text-[var(--primary)]">{p.code}</span>{" "}
                  <span className="text-[var(--text)]">{p.name}</span>
                </div>
                <StatusBadge label={p.department_name ?? "-"} tone="neutral" />
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>

      <SurfaceCard className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)]">Template Shift (Mendukung Lintas Tengah Malam)</h2>
        {shiftQ.isError ? <ErrorState message={shiftQ.error.message} onRetry={() => void shiftQ.refetch()} /> : null}
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            addShift.mutate();
          }}
          className="grid gap-2 md:grid-cols-6 md:items-end"
        >
          <input required placeholder="Kode (MALAM)" value={shCode} onChange={(e) => setShCode(e.target.value)} className={`${inputCls} font-mono uppercase`} />
          <input required placeholder="Nama Shift" value={shName} onChange={(e) => setShName(e.target.value)} className={inputCls} />
          <CraftTimeInput id="hr-shift-start" ariaLabel="Jam mulai shift" value={shStart} onChange={setShStart} allowClear={false} />
          <CraftTimeInput id="hr-shift-end" ariaLabel="Jam selesai shift" value={shEnd} onChange={setShEnd} allowClear={false} />
          <label className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] px-3 text-xs">
            <input type="checkbox" checked={shCross} onChange={(e) => setShCross(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            Lintas Hari
          </label>
          <div className="flex gap-2">
            <input type="number" min={0} value={shGrace} onChange={(e) => setShGrace(e.target.value)} placeholder="Toleransi" className={`${inputCls} font-mono tabular-nums`} />
            <ActionButton type="submit" disabled={addShift.isPending}>Simpan</ActionButton>
          </div>
        </form>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(shiftQ.data?.data ?? []).map((s) => (
            <div key={s.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[var(--text)]">{s.name}</strong>
                {s.crosses_midnight ? <StatusBadge label="Lintas Hari" tone="warning" /> : <StatusBadge label="Harian" tone="neutral" />}
              </div>
              <p className="mt-1 font-mono tabular-nums text-[var(--text-muted)]">
                {s.start_time} – {s.end_time} · Toleransi {s.grace_minutes_late} mnt
              </p>
            </div>
          ))}
        </div>
      </SurfaceCard>

      <ConfirmDialog
        open={Boolean(delDept)}
        title="Hapus Departemen?"
        description={delDept ? `Departemen "${delDept.name}" akan dinonaktifkan bila tidak memiliki karyawan aktif.` : ""}
        confirmLabel="Ya, Hapus"
        loading={rmDept.isPending}
        onCancel={() => setDelDept(null)}
        onConfirm={() => delDept && rmDept.mutate(delDept.id)}
      />
    </div>
  );
}
