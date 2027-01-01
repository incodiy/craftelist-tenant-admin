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
import { tenantRequest } from "@/lib/api-client";
import { getLocalTodayIso } from "@/lib/date-utils";
import {
  createCapexAsset,
  listCapexAssets,
  updateCapexAsset,
} from "@/lib/f6b-api";
import { makeIdemKey } from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { FinancePageShell } from "./FinanceSubNav";

interface OutletOpt {
  id: string;
  name: string;
}

export function CapexFormPage({ capexId }: { capexId?: string }) {
  const isEdit = Boolean(capexId);
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [name, setName] = useState("");
  const [outletId, setOutletId] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(() => getLocalTodayIso());
  const [acquisitionCost, setAcquisitionCost] = useState("");
  const [targetMonths, setTargetMonths] = useState("12");
  const [notes, setNotes] = useState("");
  const [recordCashOut, setRecordCashOut] = useState(true);
  const [prefilled, setPrefilled] = useState(false);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const outletsQ = useQuery({
    queryKey: ["finance", "capex-outlets", activeTenantId],
    queryFn: () => tenantRequest<OutletOpt[]>("/outlets?per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const listQ = useQuery({
    queryKey: ["finance", "capex", activeTenantId, "all"],
    queryFn: () => listCapexAssets(auth),
    enabled: Boolean(accessToken && activeTenantId && isEdit),
  });

  const existing = isEdit
    ? (listQ.data?.data ?? []).find((a) => a.id === capexId) ?? null
    : null;

  useEffect(() => {
    if (isEdit && existing && !prefilled) {
      setName(existing.name);
      setOutletId(existing.outlet_id ?? "");
      setPurchaseDate(existing.purchase_date);
      setAcquisitionCost(existing.acquisition_cost);
      setTargetMonths(existing.target_payback_months ? String(existing.target_payback_months) : "");
      setNotes(existing.notes ?? "");
      setPrefilled(true);
    }
  }, [isEdit, existing, prefilled]);

  const saveMut = useMutation({
    mutationFn: () =>
      isEdit && capexId
        ? updateCapexAsset(auth, capexId, {
            outlet_id: outletId || null,
            name: name.trim(),
            purchase_date: purchaseDate,
            acquisition_cost: acquisitionCost.trim(),
            target_payback_months: targetMonths.trim() ? Number(targetMonths) : undefined,
            notes: notes.trim() || undefined,
          })
        : createCapexAsset(
            auth,
            {
              outlet_id: outletId || null,
              name: name.trim(),
              purchase_date: purchaseDate,
              acquisition_cost: acquisitionCost.trim(),
              target_payback_months: targetMonths.trim() ? Number(targetMonths) : null,
              notes: notes.trim() || undefined,
              record_cash_out: recordCashOut,
            },
            makeIdemKey("capex"),
          ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
      void qc.invalidateQueries({ queryKey: ["finance", "cash-ledger"] });
      void qc.invalidateQueries({ queryKey: ["finance", "cash-ledger-summary"] });
      router.push("/finance/capex");
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan aset CapEx.",
      }),
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim() || Number(acquisitionCost) <= 0) {
      setFeedback({ kind: "error", text: "Nama aset dan nilai investasi (> 0) wajib diisi." });
      return;
    }
    saveMut.mutate();
  };

  const estMonthly =
    Number(acquisitionCost) > 0 && Number(targetMonths) > 0
      ? Number(acquisitionCost) / Number(targetMonths)
      : 0;
  const inputCls =
    "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none";

  return (
    <FinancePageShell
      title={isEdit ? "Edit Aset CapEx" : "Catat Investasi CapEx"}
      subtitle="Investasi peralatan dicatat terpisah dari beban P&L operasional dan dihitung otomatis terhadap target balik modal."
      action={
        <Link href="/finance/capex" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]">
          ← Kembali ke Daftar CapEx
        </Link>
      }
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {outletsQ.isError ? <ErrorState message={outletsQ.error.message} onRetry={() => void outletsQ.refetch()} /> : null}
      {isEdit && listQ.isLoading ? (
        <SkeletonBlock className="h-56 w-full" />
      ) : isEdit && listQ.isError ? (
        <ErrorState message={listQ.error.message} onRetry={() => void listQ.refetch()} />
      ) : isEdit && !existing ? (
        <ErrorState message="Aset CapEx tidak ditemukan atau sudah dihapus." onRetry={() => void listQ.refetch()} />
      ) : (
        <form onSubmit={onSubmit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
              Informasi Aset &amp; Nilai Investasi
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold sm:col-span-2">
                <span>Nama Aset / Mesin *</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Oven Deck 2 Loyang" className={inputCls} />
              </label>
              <CraftSelect
                id="capex-outlet"
                label="Outlet Penempatan"
                value={outletId}
                onChange={setOutletId}
                placeholder="Lintas Outlet / HQ"
                options={[
                  { value: "", label: "Lintas Outlet / HQ" },
                  ...(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name })),
                ]}
              />
              <div className="space-y-1.5 text-xs font-semibold">
                <label htmlFor="capex-date" className="block">Tanggal Pembelian *</label>
                <CraftDateInput id="capex-date" value={purchaseDate} onChange={setPurchaseDate} allowClear={false} required />
              </div>
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Nilai Akuisisi (Rp) *</span>
                <input required type="number" min="1" step="1" value={acquisitionCost} onChange={(e) => setAcquisitionCost(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold">
                <span>Target Balik Modal (Bulan)</span>
                <input type="number" min="1" step="1" value={targetMonths} onChange={(e) => setTargetMonths(e.target.value)} placeholder="12" className={`${inputCls} font-mono tabular-nums`} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold sm:col-span-2">
                <span>Catatan Pembelian / Nomor Seri</span>
                <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opsional — garansi, vendor, atau nomor seri mesin" className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--text)] focus:border-[var(--primary)] focus:outline-none" />
              </label>
              {!isEdit ? (
                <label className="flex items-center gap-2 text-xs font-medium text-[var(--text)] sm:col-span-2">
                  <input type="checkbox" checked={recordCashOut} onChange={(e) => setRecordCashOut(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                  Catat arus kas keluar otomatis (CAPEX_OUT, terpisah dari beban P&amp;L)
                </label>
              ) : null}
            </div>
          </SurfaceCard>

          <aside className="space-y-4 lg:sticky lg:top-20">
            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                  Ringkasan &amp; Target ROI
                </h3>
                <StatusBadge label={isEdit ? "Mode Edit" : "Aset Baru"} tone="info" />
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Nilai Investasi</dt>
                  <dd className="font-mono font-bold tabular-nums">{formatIdr(acquisitionCost || "0")}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Target Balik Modal / Bln</dt>
                  <dd className="font-mono font-bold tabular-nums">{estMonthly > 0 ? formatIdr(String(Math.round(estMonthly))) : "—"}</dd>
                </div>
                {existing ? (
                  <>
                    <div className="flex justify-between gap-2 border-t border-[var(--border)]/70 pt-2">
                      <dt className="text-[var(--text-muted)]">Progres Aktual</dt>
                      <dd className="font-mono font-bold tabular-nums">{existing.payback_progress_pct}%</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--text-muted)]">Sisa Balik Modal</dt>
                      <dd className="font-mono font-bold tabular-nums">{formatIdr(existing.remaining_to_payback)}</dd>
                    </div>
                  </>
                ) : null}
              </dl>
              <ActionButton type="submit" disabled={saveMut.isPending} className="min-h-10 w-full">
                {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan Aset CapEx"}
              </ActionButton>
            </SurfaceCard>
          </aside>
        </form>
      )}
    </FinancePageShell>
  );
}
