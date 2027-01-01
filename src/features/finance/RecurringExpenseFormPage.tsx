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
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import {
  createRecurringExpense,
  getRecurringExpense,
  updateRecurringExpense,
} from "@/lib/finance-gl-api";
import { glCadenceLabel, trimDecimalZeros } from "@/lib/gl-utils";
import { useTenantContextStore } from "@/stores/tenant-context";
import { FinancePageShell } from "./FinanceSubNav";

interface RefOpt { id: string; name: string }

export function RecurringExpenseFormPage({ recurringId }: { recurringId?: string }) {
  const isEdit = Boolean(recurringId);
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const tz = useTenantTimezone(auth);
  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight();

  const [name, setName] = useState("");
  const [outletId, setOutletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [cadence, setCadence] = useState("MONTHLY");
  const [nextRunDate, setNextRunDate] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [prefilled, setPrefilled] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  useEffect(() => {
    if (!isEdit && !nextRunDate && tz.todayIso) setNextRunDate(tz.todayIso);
  }, [isEdit, nextRunDate, tz.todayIso]);

  useUnsavedChangesGuard(dirty);

  const outQ = useQuery({
    queryKey: ["fin-gl", "outlets", activeTenantId],
    queryFn: () => tenantRequest<RefOpt[]>("/outlets?per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const catQ = useQuery({
    queryKey: ["fin-gl", "expense-categories", activeTenantId],
    queryFn: () => tenantRequest<RefOpt[]>("/masters/expense-categories?per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const detailQ = useQuery({
    queryKey: ["fin-gl", "rec-detail", activeTenantId, recurringId],
    queryFn: () => getRecurringExpense(auth, recurringId!),
    enabled: Boolean(accessToken && activeTenantId && isEdit && recurringId),
  });

  const existing = detailQ.data?.data ?? null;
  useEffect(() => {
    if (isEdit && existing && !prefilled) {
      setName(existing.name);
      setOutletId(existing.outlet_id ?? "");
      setCategoryId(existing.expense_category_id);
      setAmount(trimDecimalZeros(existing.amount));
      setCadence(existing.cadence);
      setNextRunDate(existing.next_run_date);
      setIsActive(existing.is_active);
      setPrefilled(true);
    }
  }, [isEdit, existing, prefilled]);

  const saveMut = useMutation({
    mutationFn: async (): Promise<void> => {
      if (isEdit && recurringId) {
        await updateRecurringExpense(auth, recurringId, {
          outlet_id: outletId || null,
          clear_outlet: !outletId,
          expense_category_id: categoryId,
          name: name.trim(),
          amount: amount.trim(),
          cadence: cadence as "MONTHLY" | "QUARTERLY" | "YEARLY",
          next_run_date: nextRunDate,
          is_active: isActive,
        });
      } else {
        await createRecurringExpense(auth, {
          outlet_id: outletId || null,
          expense_category_id: categoryId,
          name: name.trim(),
          amount: amount.trim(),
          cadence,
          next_run_date: nextRunDate || tz.todayIso,
        });
      }
    },
    onSuccess: () => {
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ["fin-gl", "rec"] });
      void qc.invalidateQueries({ queryKey: ["fin-gl", "rec-detail"] });
      router.push("/finance/gl?tab=assets");
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan beban rutin." }),
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim() || !categoryId || Number(amount) <= 0) {
      setFeedback({ kind: "error", text: "Nama, kategori beban, dan nominal (> 0) wajib diisi." });
      return;
    }
    saveMut.mutate();
  };

  const inputCls = "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none";

  return (
    <FinancePageShell
      title={isEdit ? "Edit Beban Rutin" : "Tambah Beban Rutin"}
      subtitle="Jadwalkan beban operasional berulang (sewa, internet, listrik, iuran) pada modul Keuangan FULL."
      requiredTier="FULL"
      action={
        <Link href="/finance/gl?tab=assets" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
          ← Kembali ke Buku Besar
        </Link>
      }
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {outQ.isError ? <ErrorState message={outQ.error.message} onRetry={() => void outQ.refetch()} /> : null}
      {catQ.isError ? <ErrorState message={catQ.error.message} onRetry={() => void catQ.refetch()} /> : null}
      {isEdit && detailQ.isLoading ? (
        <SkeletonBlock className="h-52 w-full" />
      ) : isEdit && detailQ.isError ? (
        <ErrorState message={detailQ.error.message} onRetry={() => void detailQ.refetch()} />
      ) : (
        <form onSubmit={onSubmit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div ref={leftRef}>
            <SurfaceCard className="space-y-4 p-4">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">Detail Beban Rutin</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-semibold sm:col-span-2">
                  <span>Nama Beban *</span>
                  <input required value={name} onChange={(e) => { setDirty(true); setName(e.target.value); }} placeholder="Contoh: Sewa Toko Cabang Pusat" className={inputCls} />
                </label>
                <CraftSelect
                  id="rec-cat"
                  label="Kategori Beban *"
                  value={categoryId}
                  onChange={(v) => { setDirty(true); setCategoryId(v); }}
                  placeholder="Pilih Kategori"
                  options={(catQ.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
                />
                <CraftSelect
                  id="rec-out"
                  label="Outlet"
                  value={outletId}
                  onChange={(v) => { setDirty(true); setOutletId(v); }}
                  placeholder="Lintas Outlet / HQ"
                  options={[
                    { value: "", label: "Lintas Outlet / HQ" },
                    ...(outQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name })),
                  ]}
                />
                <label className="space-y-1.5 text-xs font-semibold">
                  <span>Nominal (Rp) *</span>
                  <FormattedNumberInput
                    required
                    value={amount}
                    onValueChange={(raw) => { setDirty(true); setAmount(raw); }}
                    allowDecimal={false}
                    placeholder="0"
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </label>
                <CraftSelect
                  id="rec-cad"
                  label="Siklus Berulang"
                  value={cadence}
                  onChange={(v) => { setDirty(true); setCadence(v); }}
                  options={[
                    { value: "MONTHLY", label: "Bulanan" },
                    { value: "QUARTERLY", label: "Triwulan" },
                    { value: "YEARLY", label: "Tahunan" },
                  ]}
                />
                <div className="space-y-1.5 text-xs font-semibold">
                  <label htmlFor="rec-next" className="block">Jatuh Tempo Berikutnya *</label>
                  <CraftDateInput id="rec-next" value={nextRunDate} onChange={(v) => { setDirty(true); setNextRunDate(v); }} allowClear={false} required />
                </div>
                {isEdit ? (
                  <label className="flex min-h-10 items-center gap-2 self-end rounded-xl border border-[var(--border)] px-3 text-xs font-medium">
                    <input type="checkbox" checked={isActive} onChange={(e) => { setDirty(true); setIsActive(e.target.checked); }} className="h-4 w-4 accent-[var(--primary)]" />
                    Jadwal Aktif
                  </label>
                ) : null}
              </div>
            </SurfaceCard>
          </div>
          <aside style={asideStyle} className={`lg:sticky lg:top-20 ${asideScrollCls}`}>
            <div ref={asideContentRef} className="space-y-4">
              <SurfaceCard className="space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide">Ringkasan Jadwal</h3>
                  <StatusBadge label={isActive ? "Aktif" : "Nonaktif"} tone={isActive ? "success" : "neutral"} dot />
                </div>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Nominal</dt><dd className="font-mono font-bold tabular-nums">{formatIdr(amount || "0")}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Siklus</dt><dd className="font-semibold">{glCadenceLabel(cadence)}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Jatuh Tempo</dt><dd className="font-mono tabular-nums">{nextRunDate || "—"}</dd></div>
                </dl>
                <ActionButton type="submit" disabled={saveMut.isPending} className="min-h-10 w-full">
                  {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan Beban Rutin"}
                </ActionButton>
              </SurfaceCard>
            </div>
          </aside>
        </form>
      )}
    </FinancePageShell>
  );
}
