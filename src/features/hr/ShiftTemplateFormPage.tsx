"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftTimeInput,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import {
  createShiftTemplate,
  listShiftTemplates,
  updateShiftTemplate,
} from "@/lib/hr-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { HrPageShell } from "./HrSubNav";

function calcDurationMinutes(start: string, end: string, crosses: boolean): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  const s = sh * 60 + sm;
  let e = eh * 60 + em;
  if (crosses || e <= s) e += 24 * 60;
  return Math.max(0, e - s);
}

export function ShiftTemplateFormPage({ shiftId }: { shiftId?: string }) {
  const isEdit = Boolean(shiftId);
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("16:00");
  const [crossesMidnight, setCrossesMidnight] = useState(false);
  const [graceMinutes, setGraceMinutes] = useState("10");
  const [breakMinutes, setBreakMinutes] = useState("45");
  const [isActive, setIsActive] = useState(true);
  const [prefilled, setPrefilled] = useState(false);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const listQ = useQuery({
    queryKey: ["hr", "shifts", activeTenantId],
    queryFn: () => listShiftTemplates(auth),
    enabled: Boolean(accessToken && activeTenantId && isEdit),
  });
  const existing = isEdit ? (listQ.data?.data ?? []).find((s) => s.id === shiftId) ?? null : null;

  useEffect(() => {
    if (isEdit && existing && !prefilled) {
      setCode(existing.code);
      setName(existing.name);
      setStartTime(existing.start_time.slice(0, 5));
      setEndTime(existing.end_time.slice(0, 5));
      setCrossesMidnight(existing.crosses_midnight);
      setGraceMinutes(String(existing.grace_minutes_late));
      setBreakMinutes(String(existing.break_minutes));
      setIsActive(existing.is_active);
      setPrefilled(true);
    }
  }, [isEdit, existing, prefilled]);

  const saveMut = useMutation({
    mutationFn: async (): Promise<void> => {
      if (isEdit && shiftId) {
        await updateShiftTemplate(auth, shiftId, {
          name: name.trim(),
          start_time: `${startTime}:00`,
          end_time: `${endTime}:00`,
          crosses_midnight: crossesMidnight,
          grace_minutes_late: Number(graceMinutes) || 0,
          break_minutes: Number(breakMinutes) || 0,
          is_active: isActive,
        });
      } else {
        await createShiftTemplate(auth, {
          code: code.trim().toUpperCase(),
          name: name.trim(),
          start_time: `${startTime}:00`,
          end_time: `${endTime}:00`,
          crosses_midnight: crossesMidnight,
          grace_minutes_late: Number(graceMinutes) || 0,
          break_minutes: Number(breakMinutes) || 0,
        });
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["hr", "shifts"] });
      router.push("/hr/employees");
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan template shift." }),
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim() || (!isEdit && !code.trim())) {
      setFeedback({ kind: "error", text: "Kode dan nama shift wajib diisi." });
      return;
    }
    saveMut.mutate();
  };

  const totalMin = calcDurationMinutes(startTime, endTime, crossesMidnight);
  const netMin = Math.max(0, totalMin - (Number(breakMinutes) || 0));
  const autoCross = crossesMidnight || endTime <= startTime;
  const inputCls = "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none";

  return (
    <HrPageShell
      title={isEdit ? `Edit Shift ${code}` : "Tambah Template Shift Kerja"}
      subtitle="Mendukung shift lintas tengah malam untuk produksi subuh & toko malam."
      action={
        <Link href="/hr/employees" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
          ← Kembali ke SDM
        </Link>
      }
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {isEdit && listQ.isLoading ? (
        <SkeletonBlock className="h-52 w-full" />
      ) : isEdit && listQ.isError ? (
        <ErrorState message={listQ.error.message} onRetry={() => void listQ.refetch()} />
      ) : isEdit && !existing ? (
        <ErrorState message="Template shift tidak ditemukan." onRetry={() => void listQ.refetch()} />
      ) : (
        <form onSubmit={onSubmit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide">Pengaturan Jam Kerja</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Kode Shift *</span>
                <input required disabled={isEdit} value={code} onChange={(e) => setCode(e.target.value)} placeholder="MALAM" className={`${inputCls} font-mono uppercase disabled:opacity-60`} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Nama Shift *</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Shift Produksi Subuh" className={inputCls} />
              </label>
              <div className="space-y-1.5 text-xs font-semibold">
                <span className="block">Jam Masuk</span>
                <CraftTimeInput id="sh-start" ariaLabel="Jam masuk shift" value={startTime} onChange={setStartTime} allowClear={false} />
              </div>
              <div className="space-y-1.5 text-xs font-semibold">
                <span className="block">Jam Pulang</span>
                <CraftTimeInput id="sh-end" ariaLabel="Jam pulang shift" value={endTime} onChange={setEndTime} allowClear={false} />
              </div>
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Toleransi Terlambat (menit)</span>
                <input type="number" min="0" value={graceMinutes} onChange={(e) => setGraceMinutes(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Durasi Istirahat (menit)</span>
                <input type="number" min="0" value={breakMinutes} onChange={(e) => setBreakMinutes(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
              </label>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input type="checkbox" checked={crossesMidnight} onChange={(e) => setCrossesMidnight(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                Lintas Tengah Malam
              </label>
              {isEdit ? (
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                  Template Aktif
                </label>
              ) : null}
            </div>
          </SurfaceCard>
          <aside className="space-y-4 lg:sticky lg:top-20">
            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide">Pratinjau Durasi</h3>
                <StatusBadge label={autoCross ? "Lintas Hari" : "Harian"} tone={autoCross ? "warning" : "neutral"} />
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Jam Kerja</dt><dd className="font-mono font-bold tabular-nums">{startTime} – {endTime}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Durasi Kotor</dt><dd className="font-mono tabular-nums">{(totalMin / 60).toFixed(1)} jam</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Durasi Bersih</dt><dd className="font-mono font-bold tabular-nums text-[var(--primary)]">{(netMin / 60).toFixed(1)} jam</dd></div>
              </dl>
              <ActionButton type="submit" disabled={saveMut.isPending} className="min-h-10 w-full">
                {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan Template Shift"}
              </ActionButton>
            </SurfaceCard>
          </aside>
        </form>
      )}
    </HrPageShell>
  );
}
