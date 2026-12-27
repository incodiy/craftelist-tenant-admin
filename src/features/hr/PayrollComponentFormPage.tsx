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
  formatIdr,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { getLocalTodayIso } from "@/lib/date-utils";
import {
  createPayrollComponent,
  listPayrollComponents,
  updatePayrollComponent,
} from "@/lib/hr-full-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { HrPageShell } from "./HrSubNav";

export function PayrollComponentFormPage({ componentId }: { componentId?: string }) {
  const isEdit = Boolean(componentId);
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [compType, setCompType] = useState("EARNING");
  const [isTaxable, setIsTaxable] = useState(true);
  const [isJhtJp, setIsJhtJp] = useState(false);
  const [ratePercent, setRatePercent] = useState("");
  const [fixedAmount, setFixedAmount] = useState("");
  const [wageCap, setWageCap] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState(() => getLocalTodayIso());
  const [effectiveTo, setEffectiveTo] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [prefilled, setPrefilled] = useState(false);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const listQ = useQuery({
    queryKey: ["hr", "payroll-components", activeTenantId],
    queryFn: () => listPayrollComponents(auth),
    enabled: Boolean(accessToken && activeTenantId && isEdit),
  });
  const existing = isEdit ? (listQ.data?.data ?? []).find((c) => c.id === componentId) ?? null : null;

  useEffect(() => {
    if (isEdit && existing && !prefilled) {
      setCode(existing.code);
      setName(existing.name);
      setCompType(existing.component_type);
      setIsTaxable(existing.is_taxable);
      setIsJhtJp(existing.is_jht_or_jp_deduction);
      setRatePercent(existing.rate_percent ?? "");
      setFixedAmount(existing.fixed_amount ?? "");
      setWageCap(existing.wage_cap_amount ?? "");
      setEffectiveFrom(existing.effective_from);
      setEffectiveTo(existing.effective_to ?? "");
      setIsActive(existing.is_active);
      setPrefilled(true);
    }
  }, [isEdit, existing, prefilled]);

  const saveMut = useMutation({
    mutationFn: async (): Promise<void> => {
      if (isEdit && componentId) {
        await updatePayrollComponent(auth, componentId, {
          name: name.trim(),
          is_taxable: isTaxable,
          is_jht_or_jp_deduction: isJhtJp,
          rate_percent: ratePercent.trim() || undefined,
          fixed_amount: fixedAmount.trim() || undefined,
          wage_cap_amount: wageCap.trim() || undefined,
          effective_to: effectiveTo.trim() || undefined,
          is_active: isActive,
        });
      } else {
        await createPayrollComponent(auth, {
          code: code.trim().toUpperCase(),
          name: name.trim(),
          component_type: compType,
          is_taxable: isTaxable,
          is_jht_or_jp_deduction: isJhtJp,
          rate_percent: ratePercent.trim() || null,
          fixed_amount: fixedAmount.trim() || null,
          wage_cap_amount: wageCap.trim() || null,
          effective_from: effectiveFrom,
          effective_to: effectiveTo.trim() || null,
        });
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["hr", "payroll-components"] });
      router.push("/hr/payroll");
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan komponen payroll." }),
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim() || (!isEdit && !code.trim())) {
      setFeedback({ kind: "error", text: "Kode dan nama komponen wajib diisi." });
      return;
    }
    saveMut.mutate();
  };

  const sampleBase = 5_000_000;
  const capped = wageCap && Number(wageCap) > 0 ? Math.min(sampleBase, Number(wageCap)) : sampleBase;
  const previewAmount = ratePercent && Number(ratePercent) > 0
    ? (capped * Number(ratePercent)) / 100
    : fixedAmount
      ? Number(fixedAmount)
      : 0;
  const inputCls = "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none";

  return (
    <HrPageShell
      title={isEdit ? `Edit Komponen ${code}` : "Tambah Komponen BPJS & Gaji"}
      subtitle="Atur persentase, nominal tetap, dan plafon upah BPJS yang berlaku dinamis pada perhitungan payroll."
      requiredTier="FULL"
      action={
        <Link href="/hr/payroll" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
          ← Kembali ke Kasbon &amp; Payroll
        </Link>
      }
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {isEdit && listQ.isLoading ? (
        <SkeletonBlock className="h-56 w-full" />
      ) : isEdit && listQ.isError ? (
        <ErrorState message={listQ.error.message} onRetry={() => void listQ.refetch()} />
      ) : isEdit && !existing ? (
        <ErrorState message="Komponen payroll tidak ditemukan." onRetry={() => void listQ.refetch()} />
      ) : (
        <form onSubmit={onSubmit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">Konfigurasi Komponen</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Kode Komponen *</span>
                <input required disabled={isEdit} value={code} onChange={(e) => setCode(e.target.value)} placeholder="BPJS_JHT_EMP" className={`${inputCls} font-mono uppercase disabled:opacity-60`} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Nama Komponen *</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="BPJS JHT Karyawan" className={inputCls} />
              </label>
              <CraftSelect
                id="pc-type"
                label="Jenis Komponen"
                value={compType}
                onChange={setCompType}
                disabled={isEdit}
                options={[
                  { value: "EARNING", label: "Pendapatan / Tunjangan" },
                  { value: "DEDUCTION", label: "Potongan Karyawan" },
                  { value: "COMPANY_CONTRIBUTION", label: "Iuran Perusahaan (BPJS)" },
                ]}
              />
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Tarif Persentase (%)</span>
                <input type="number" step="0.01" min="0" value={ratePercent} onChange={(e) => setRatePercent(e.target.value)} placeholder="Mis. 2.00" className={`${inputCls} font-mono tabular-nums`} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Nominal Tetap (Rp)</span>
                <input type="number" step="1000" min="0" value={fixedAmount} onChange={(e) => setFixedAmount(e.target.value)} placeholder="Opsional" className={`${inputCls} font-mono tabular-nums`} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Plafon Upah BPJS (Rp)</span>
                <input type="number" step="1000" min="0" value={wageCap} onChange={(e) => setWageCap(e.target.value)} placeholder="Kosong = tanpa plafon" className={`${inputCls} font-mono tabular-nums`} />
              </label>
              <div className="space-y-1.5 text-xs font-semibold">
                <label htmlFor="pc-from" className="block">Berlaku Mulai</label>
                <CraftDateInput id="pc-from" value={effectiveFrom} onChange={setEffectiveFrom} disabled={isEdit} allowClear={false} />
              </div>
              <div className="space-y-1.5 text-xs font-semibold">
                <label htmlFor="pc-to" className="block">Berlaku Sampai (Opsional)</label>
                <CraftDateInput id="pc-to" value={effectiveTo} onChange={setEffectiveTo} />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input type="checkbox" checked={isTaxable} onChange={(e) => setIsTaxable(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                Kena Pajak PPh 21
              </label>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input type="checkbox" checked={isJhtJp} onChange={(e) => setIsJhtJp(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                Pengurang JHT/JP (True-Up Pasal 17)
              </label>
              {isEdit ? (
                <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                  Komponen Aktif Digunakan pada Payroll Berikutnya
                </label>
              ) : null}
            </div>
          </SurfaceCard>
          <aside className="space-y-4 lg:sticky lg:top-20">
            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide">Pratinjau Simulasi</h3>
                <StatusBadge label={isActive ? "Aktif" : "Nonaktif"} tone={isActive ? "success" : "neutral"} dot />
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">Ilustrasi perhitungan untuk gaji pokok Rp 5.000.000:</p>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Dasar Upah (dibatasi plafon)</dt><dd className="font-mono tabular-nums">{formatIdr(String(capped))}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Nilai Estimasi</dt><dd className="font-mono font-bold tabular-nums text-[var(--primary)]">{formatIdr(String(Math.round(previewAmount)))}</dd></div>
              </dl>
              <ActionButton type="submit" disabled={saveMut.isPending} className="min-h-10 w-full">
                {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan Komponen"}
              </ActionButton>
            </SurfaceCard>
          </aside>
        </form>
      )}
    </HrPageShell>
  );
}
