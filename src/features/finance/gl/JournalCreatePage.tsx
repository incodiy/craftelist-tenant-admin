"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftDateInput,
  CraftSelect,
  ErrorState,
  formatIdr,
  Plus,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { useGlPermissions } from "@/hooks/useGlPermissions";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import { createJournal, listCoa } from "@/lib/finance-gl-api";
import { computeJournalLinesBalance, type JournalDraftLine } from "@/lib/gl-utils";
import { useTenantContextStore } from "@/stores/tenant-context";
import { FinancePageShell } from "../FinanceSubNav";

interface RefOutlet {
  id: string;
  name: string;
}

function newLine(key: string): JournalDraftLine {
  return { key, account_id: "", outlet_id: "", debit: "", credit: "", memo: "" };
}

export function JournalCreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const perms = useGlPermissions(auth);
  const tz = useTenantTimezone(auth);

  const [entryDate, setEntryDate] = useState("");
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<JournalDraftLine[]>([newLine("l-1"), newLine("l-2")]);
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);
  const seqRef = useRef(3);
  const idemRef = useRef("");
  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(String(lines.length));

  useEffect(() => {
    if (!entryDate && tz.todayIso) setEntryDate(tz.todayIso);
  }, [entryDate, tz.todayIso]);

  useUnsavedChangesGuard(dirty);

  const coaQ = useQuery({
    queryKey: ["fin-gl", "coa", activeTenantId],
    queryFn: () => listCoa(auth),
    enabled: Boolean(accessToken && activeTenantId && perms.canManageGl),
  });
  const outQ = useQuery({
    queryKey: ["fin-gl", "outlets", activeTenantId],
    queryFn: () => tenantRequest<RefOutlet[]>("/outlets?per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId && perms.canManageGl),
  });

  const balance = useMemo(() => computeJournalLinesBalance(lines), [lines]);
  const activeAccounts = (coaQ.data?.data ?? []).filter((a) => a.is_active);
  const accountOptions = activeAccounts.map((a) => ({ value: a.id, label: `${a.code} — ${a.name}` }));
  const outletOptions = [
    { value: "", label: "HQ / Lintas Outlet" },
    ...(outQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name })),
  ];

  const updateLine = (key: string, patch: Partial<JournalDraftLine>) => {
    setDirty(true);
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const addLine = () => {
    setDirty(true);
    const id = `l-${seqRef.current++}`;
    setLines((prev) => [...prev, newLine(id)]);
  };

  const removeLine = (key: string) => {
    if (lines.length <= 2) return;
    setDirty(true);
    setLines((prev) => prev.filter((l) => l.key !== key));
  };

  const saveMut = useMutation({
    mutationFn: (postImmediately: boolean) => {
      if (!idemRef.current) idemRef.current = `je-manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const payloadLines = lines
        .filter((l) => l.account_id && (Number(l.debit || 0) > 0 || Number(l.credit || 0) > 0))
        .map((l) => ({
          account_id: l.account_id,
          outlet_id: l.outlet_id || null,
          debit: l.debit.trim() || "0",
          credit: l.credit.trim() || "0",
          memo: l.memo.trim() || null,
        }));
      return createJournal(auth, {
        entry_date: entryDate || tz.todayIso,
        entry_source: "MANUAL",
        description: description.trim(),
        post_immediately: postImmediately,
        idempotency_key: idemRef.current,
        lines: payloadLines,
      });
    },
    onSuccess: () => {
      idemRef.current = "";
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
      router.push("/finance/gl?tab=journals");
    },
    onError: (e) => {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan jurnal." });
    },
  });

  const submitWith = (postImmediately: boolean) => {
    setFeedback(null);
    if (!description.trim()) {
      setFeedback({ kind: "error", text: "Keterangan jurnal wajib diisi." });
      return;
    }
    if (!balance.isBalanced) {
      setFeedback({
        kind: "error",
        text: balance.hasSingleSideIssue
          ? "Setiap baris hanya boleh berisi Debit ATAU Kredit (tidak keduanya sekaligus)."
          : "Jurnal harus memiliki minimal 2 baris valid dengan total Debit = Kredit (> 0).",
      });
      return;
    }
    saveMut.mutate(postImmediately);
  };

  if (!perms.isLoading && !perms.canManageGl) {
    return (
      <FinancePageShell title="Buat Jurnal Manual" subtitle="Akses terbatas." requiredTier="FULL">
        <SurfaceCard className="p-6 text-center text-sm text-[var(--text-muted)]">
          Akun Anda tidak memiliki izin <code>finance.manage_gl</code> untuk membuat jurnal.
        </SurfaceCard>
      </FinancePageShell>
    );
  }

  return (
    <FinancePageShell
      title="Buat Jurnal Manual Berimbang"
      subtitle="Entri jurnal bisnis multi-baris (dompet PRIBADI terisolasi). Simpan sebagai Draf atau langsung Posting ke Buku Besar."
      requiredTier="FULL"
      action={
        <Link
          href="/finance/gl?tab=journals"
          className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold hover:bg-[var(--surface-elevated)]"
        >
          ← Kembali ke Jurnal GL
        </Link>
      }
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {coaQ.isError ? <ErrorState message={coaQ.error.message} onRetry={() => void coaQ.refetch()} /> : null}
      {outQ.isError ? <ErrorState message={outQ.error.message} onRetry={() => void outQ.refetch()} /> : null}

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          submitWith(true);
        }}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
      >
        <div ref={leftRef} className="space-y-4">
          <SurfaceCard className="space-y-4 p-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
              1. Header Jurnal
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 text-xs font-semibold">
                <label htmlFor="j-date" className="block">Tanggal Jurnal *</label>
                <CraftDateInput
                  id="j-date"
                  value={entryDate}
                  onChange={(v) => {
                    setDirty(true);
                    setEntryDate(v);
                  }}
                  allowClear={false}
                  required
                />
              </div>
              <label className="space-y-1.5 text-xs font-semibold sm:col-span-2">
                <span>Keterangan Jurnal *</span>
                <input
                  required
                  value={description}
                  onChange={(e) => {
                    setDirty(true);
                    setDescription(e.target.value);
                  }}
                  placeholder="Contoh: Koreksi reklasifikasi beban listrik ke produksi"
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
                />
              </label>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
                2. Baris Debit &amp; Kredit ({lines.length})
              </h2>
              <ActionButton type="button" variant="secondary" onClick={addLine}>
                <Plus className="mr-1 h-4 w-4" /> Tambah Baris
              </ActionButton>
            </div>

            <div className="space-y-3">
              {lines.map((line, idx) => (
                <div
                  key={line.key}
                  className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-[var(--text-muted)]">
                      Baris #{idx + 1}
                    </span>
                    {lines.length > 2 ? (
                      <button
                        type="button"
                        onClick={() => removeLine(line.key)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] hover:bg-[var(--danger)]/10"
                        aria-label={`Hapus baris ${idx + 1}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <CraftSelect
                      id={`jl-acc-${line.key}`}
                      label="Akun CoA *"
                      value={line.account_id}
                      onChange={(v) => updateLine(line.key, { account_id: v })}
                      placeholder="Pilih Akun"
                      options={accountOptions}
                    />
                    <CraftSelect
                      id={`jl-out-${line.key}`}
                      label="Outlet (opsional)"
                      value={line.outlet_id}
                      onChange={(v) => updateLine(line.key, { outlet_id: v })}
                      options={outletOptions}
                    />
                    <label className="space-y-1 text-xs font-semibold">
                      <span>Debit (Rp)</span>
                      <FormattedNumberInput
                        value={line.debit}
                        onValueChange={(raw) =>
                          updateLine(line.key, { debit: raw, ...(Number(raw) > 0 ? { credit: "" } : {}) })
                        }
                        placeholder="0"
                        className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold">
                      <span>Kredit (Rp)</span>
                      <FormattedNumberInput
                        value={line.credit}
                        onValueChange={(raw) =>
                          updateLine(line.key, { credit: raw, ...(Number(raw) > 0 ? { debit: "" } : {}) })
                        }
                        placeholder="0"
                        className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                      <span>Memo Baris (opsional)</span>
                      <input
                        value={line.memo}
                        onChange={(e) => updateLine(line.key, { memo: e.target.value })}
                        placeholder="Catatan spesifik baris akun"
                        className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        </div>

        <aside style={asideStyle} className={`lg:sticky lg:top-20 ${asideScrollCls}`}>
          <div ref={asideContentRef} className="space-y-4">
          <SurfaceCard className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                Ringkasan Keseimbangan
              </h3>
              <StatusBadge
                label={balance.isBalanced ? "Seimbang" : "Belum Seimbang"}
                tone={balance.isBalanced ? "success" : "warning"}
                dot
              />
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Total Debit</dt>
                <dd className="font-mono font-bold tabular-nums">{formatIdr(String(balance.totalDebit))}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Total Kredit</dt>
                <dd className="font-mono font-bold tabular-nums">{formatIdr(String(balance.totalCredit))}</dd>
              </div>
              <div className="flex justify-between gap-2 border-t border-[var(--border)] pt-2">
                <dt className="text-[var(--text-muted)]">Selisih (Dr − Cr)</dt>
                <dd className={`font-mono font-bold tabular-nums ${balance.diff === 0 ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}`}>
                  {formatIdr(String(balance.diff))}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Baris Valid</dt>
                <dd className="font-mono tabular-nums">{balance.validLineCount} baris</dd>
              </div>
            </dl>

            <div className="space-y-2 pt-1">
              <ActionButton
                type="submit"
                disabled={saveMut.isPending || !balance.isBalanced}
                className="min-h-10 w-full"
              >
                {saveMut.isPending ? "Memproses..." : "Posting ke Buku Besar"}
              </ActionButton>
              <ActionButton
                type="button"
                variant="secondary"
                disabled={saveMut.isPending || !balance.isBalanced}
                onClick={() => submitWith(false)}
                className="min-h-10 w-full"
              >
                Simpan sebagai Draf
              </ActionButton>
            </div>
          </SurfaceCard>
          </div>
        </aside>
      </form>
    </FinancePageShell>
  );
}
