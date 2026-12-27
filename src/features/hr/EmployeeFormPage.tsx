"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftDateInput,
  CraftSelect,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { tenantRequest } from "@/lib/api-client";
import { getLocalTodayIso } from "@/lib/date-utils";
import {
  createEmployee,
  getEmployee,
  listDepartments,
  listPositions,
  PTKP_OPTIONS,
  rotateEmployeeQr,
  updateEmployee,
} from "@/lib/hr-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { HrPageShell } from "./HrSubNav";

interface OutletOpt {
  id: string;
  name: string;
  code: string;
}

export function EmployeeFormPage({ employeeId }: { employeeId?: string }) {
  const isEdit = Boolean(employeeId);
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [code, setCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [deptId, setDeptId] = useState("");
  const [posId, setPosId] = useState("");
  const [homeOutletId, setHomeOutletId] = useState("");
  const [costCenterId, setCostCenterId] = useState("");
  const [joinedDate, setJoinedDate] = useState(() => getLocalTodayIso());
  const [status, setStatus] = useState("ACTIVE");
  const [ptkp, setPtkp] = useState("TK/0");
  const [baseSalary, setBaseSalary] = useState("0");
  const [nik, setNik] = useState("");
  const [npwp, setNpwp] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [kioskPin, setKioskPin] = useState("");
  const [qrOnce, setQrOnce] = useState<string | null>(null);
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
  const outQ = useQuery({
    queryKey: ["hr", "outlets", activeTenantId],
    queryFn: () => tenantRequest<OutletOpt[]>("/outlets?per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const detailQ = useQuery({
    queryKey: ["hr", "employee", employeeId],
    queryFn: () => getEmployee(auth, employeeId!),
    enabled: Boolean(accessToken && activeTenantId && employeeId),
  });

  useEffect(() => {
    const e = detailQ.data?.data;
    if (!e) return;
    setCode(e.employee_code);
    setFullName(e.full_name);
    setDeptId(e.department_id);
    setPosId(e.job_position_id);
    setHomeOutletId(e.home_outlet_id ?? "");
    setCostCenterId(e.cost_center_outlet_id ?? "");
    setJoinedDate(e.joined_date);
    setStatus(e.employment_status);
    setPtkp(e.ptkp_status);
    setBaseSalary(e.base_salary);
  }, [detailQ.data]);

  const saveMut = useMutation({
    mutationFn: () => {
      if (isEdit) {
        return updateEmployee(auth, employeeId!, {
          full_name: fullName.trim(),
          department_id: deptId,
          job_position_id: posId,
          home_outlet_id: homeOutletId || null,
          clear_home_outlet: !homeOutletId,
          cost_center_outlet_id: costCenterId || null,
          clear_cost_center_outlet: !costCenterId,
          employment_status: status,
          ptkp_status: ptkp,
          base_salary: baseSalary.trim(),
          ...(nik.trim() ? { nik: nik.trim() } : {}),
          ...(npwp.trim() ? { npwp: npwp.trim() } : {}),
          ...(bankAccount.trim() ? { bank_account: bankAccount.trim() } : {}),
          ...(kioskPin.trim() ? { kiosk_pin: kioskPin.trim() } : {}),
        });
      }
      return createEmployee(auth, {
        employee_code: code.trim().toUpperCase(),
        full_name: fullName.trim(),
        department_id: deptId,
        job_position_id: posId,
        home_outlet_id: homeOutletId || null,
        cost_center_outlet_id: costCenterId || null,
        joined_date: joinedDate,
        employment_status: status,
        ptkp_status: ptkp,
        base_salary: baseSalary.trim(),
        nik: nik.trim() || null,
        npwp: npwp.trim() || null,
        bank_account: bankAccount.trim() || null,
        kiosk_pin: kioskPin.trim() || null,
      });
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["hr", "employees"] });
      void qc.invalidateQueries({ queryKey: ["hr", "employee", employeeId] });
      setNik("");
      setNpwp("");
      setBankAccount("");
      setKioskPin("");
      setFeedback({
        kind: "success",
        text: isEdit ? "Data karyawan diperbarui." : `Karyawan ${res.data.employee_code} berhasil dibuat.`,
      });
      if (!isEdit) router.push(`/hr/employees/${res.data.id}/edit`);
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan data karyawan.",
      }),
  });

  const qrMut = useMutation({
    mutationFn: () => rotateEmployeeQr(auth, employeeId!),
    onSuccess: (res) => {
      setQrOnce(res.data.qr_token_once);
      void qc.invalidateQueries({ queryKey: ["hr", "employee", employeeId] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menerbitkan token QR.",
      }),
  });

  const inputCls =
    "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]";
  const outletOptions = [
    { value: "", label: "Kantor Pusat / HQ (Tenant-wide)" },
    ...(outQ.data?.data ?? []).map((o) => ({ value: o.id, label: `${o.name} (${o.code})` })),
  ];
  const existing = detailQ.data?.data;

  return (
    <HrPageShell
      title={isEdit ? `Edit Karyawan: ${existing?.full_name ?? ""}` : "Tambah Karyawan Baru"}
      subtitle="Form 2-kolom terstruktur. PII disimpan terenkripsi AES-256-GCM dan PIN di-hash Argon2id."
      action={
        <Link href="/hr/employees" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)]">
          ← Kembali ke Daftar
        </Link>
      }
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {deptQ.isError ? <ErrorState message={deptQ.error.message} onRetry={() => void deptQ.refetch()} /> : null}
      {posQ.isError ? <ErrorState message={posQ.error.message} onRetry={() => void posQ.refetch()} /> : null}
      {outQ.isError ? <ErrorState message={outQ.error.message} onRetry={() => void outQ.refetch()} /> : null}
      {isEdit && detailQ.isLoading ? (
        <SkeletonBlock className="h-64 w-full" />
      ) : (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setFeedback(null);
            saveMut.mutate();
          }}
          className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
        >
          <div className="space-y-4">
            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--text)]">1. Identitas &amp; Penempatan</h2>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-muted)]">Kode Karyawan</span>
                  <input required disabled={isEdit} value={code} onChange={(e) => setCode(e.target.value)} placeholder="EMP-004" className={`${inputCls} font-mono uppercase disabled:opacity-60`} />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-muted)]">Nama Lengkap</span>
                  <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} />
                </label>
                <CraftSelect
                  id="emp-dept"
                  label="Departemen"
                  value={deptId}
                  onChange={setDeptId}
                  placeholder="Pilih Departemen"
                  options={(deptQ.data?.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
                />
                <CraftSelect
                  id="emp-pos"
                  label="Jabatan"
                  value={posId}
                  onChange={setPosId}
                  placeholder="Pilih Jabatan"
                  options={(posQ.data?.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
                />
                <CraftSelect id="emp-home" label="Outlet Asal (Home)" value={homeOutletId} onChange={setHomeOutletId} options={outletOptions} />
                <CraftSelect id="emp-cc" label="Cost Center Laba Rugi" value={costCenterId} onChange={setCostCenterId} options={outletOptions} />
                <div className="space-y-1 text-xs">
                  <label htmlFor="emp-joined" className="block font-semibold text-[var(--text-muted)]">Tanggal Bergabung</label>
                  <CraftDateInput id="emp-joined" ariaLabel="Tanggal Bergabung" value={joinedDate} onChange={setJoinedDate} disabled={isEdit} />
                </div>
                <CraftSelect
                  id="emp-status"
                  label="Status Karyawan"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "ACTIVE", label: "Aktif" },
                    { value: "INACTIVE", label: "Nonaktif" },
                    { value: "RESIGNED", label: "Resign" },
                  ]}
                />
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--text)]">2. Pajak, Gaji &amp; PII Terenkripsi</h2>
              <div className="grid gap-3 md:grid-cols-2">
                <CraftSelect id="emp-ptkp" label="Status PTKP" value={ptkp} onChange={setPtkp} options={PTKP_OPTIONS.map((p) => ({ value: p, label: p }))} />
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-muted)]">Gaji Pokok (Rp)</span>
                  <input type="number" min="0" step="0.0001" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-muted)]">NIK {existing?.nik_hint ? `(${existing.nik_hint})` : ""}</span>
                  <input value={nik} onChange={(e) => setNik(e.target.value)} placeholder={isEdit ? "Kosongkan bila tidak diubah" : "16 digit NIK"} className={`${inputCls} font-mono`} />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-muted)]">NPWP {existing?.npwp_hint ? `(${existing.npwp_hint})` : ""}</span>
                  <input value={npwp} onChange={(e) => setNpwp(e.target.value)} placeholder={isEdit ? "Kosongkan bila tidak diubah" : "Opsional"} className={`${inputCls} font-mono`} />
                </label>
                <label className="space-y-1 text-xs md:col-span-2">
                  <span className="font-semibold text-[var(--text-muted)]">No. Rekening {existing?.bank_account_hint ? `(${existing.bank_account_hint})` : ""}</span>
                  <input value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} placeholder={isEdit ? "Kosongkan bila tidak diubah" : "Nomor rekening payroll"} className={`${inputCls} font-mono`} />
                </label>
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--text)]">3. Kredensial Kiosk Absensi</h2>
              <label className="block max-w-xs space-y-1 text-xs">
                <span className="font-semibold text-[var(--text-muted)]">PIN Kiosk (4–8 digit, Argon2id)</span>
                <input type="password" inputMode="numeric" value={kioskPin} onChange={(e) => setKioskPin(e.target.value)} placeholder={isEdit ? "Isi untuk set ulang / buka kunci" : "Contoh: 246810"} className={`${inputCls} font-mono`} />
              </label>
              {isEdit ? (
                <div className="space-y-2 border-t border-[var(--border)] pt-3">
                  <ActionButton type="button" variant="secondary" disabled={qrMut.isPending} onClick={() => qrMut.mutate()}>
                    {qrMut.isPending ? "Menerbitkan..." : "Terbitkan Token QR Baru (1× tampil)"}
                  </ActionButton>
                  {qrOnce ? (
                    <div className="rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 p-3 text-xs">
                      <p className="font-semibold text-[var(--text)]">Salin Token QR Sekarang (tidak disimpan plaintext):</p>
                      <p className="mt-1 break-all font-mono text-[11px] text-[var(--primary)]">{qrOnce}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </SurfaceCard>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--text)]">Status &amp; Simpan</h2>
              <div className="space-y-1.5 text-xs text-[var(--text-muted)]">
                <div className="flex items-center justify-between">
                  <span>Status</span>
                  <StatusBadge label={status} tone={status === "ACTIVE" ? "success" : "neutral"} />
                </div>
                <div className="flex items-center justify-between">
                  <span>Cost Center</span>
                  <span className="font-medium text-[var(--text)]">{costCenterId ? "Outlet Terpilih" : "Overhead HQ"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>PIN Kiosk</span>
                  <StatusBadge label={existing?.has_kiosk_pin || kioskPin ? "Siap" : "Belum"} tone={existing?.has_kiosk_pin || kioskPin ? "success" : "neutral"} />
                </div>
              </div>
              <ActionButton type="submit" className="w-full" disabled={saveMut.isPending || !deptId || !posId}>
                {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan Karyawan"}
              </ActionButton>
            </SurfaceCard>
          </aside>
        </form>
      )}
    </HrPageShell>
  );
}
