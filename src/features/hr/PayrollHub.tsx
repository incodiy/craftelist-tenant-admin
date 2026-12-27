"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftDateInput,
  CraftSelect,
  CraftSlidingTabs,
  DetailDrawer,
  DetailKeyValueGrid,
  ErrorState,
  formatIdr,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { listEmployees } from "@/lib/hr-api";
import {
  createCashAdvance,
  createPayrollRun,
  disburseCashAdvance,
  listCashAdvances,
  listPayrollComponents,
  listPayrollRuns,
  listTerBrackets,
  updateTerBracket,
  type CashAdvanceDto,
  type PayrollComponentDto,
  type PayrollRunDto,
  type TaxTerBracketDto,
} from "@/lib/hr-full-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { CashAdvanceDetailDrawer, TerBracketDetailDrawer } from "./HrDetailDrawers";
import { HrPageShell } from "./HrSubNav";

type RunRow = PayrollRunDto & Record<string, unknown>;
type CaRow = CashAdvanceDto & Record<string, unknown>;
type CompRow = PayrollComponentDto & Record<string, unknown>;
type TerRow = TaxTerBracketDto & Record<string, unknown>;

const RUN_TONE: Record<string, "success" | "warning" | "neutral"> = { PAID: "success", APPROVED: "warning", DRAFT: "neutral" };

export function PayrollHub() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const [tab, setTab] = useState<"runs" | "kasbon" | "components" | "ter">("runs");
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const now = new Date();
  const [periodYear, setPeriodYear] = useState(String(now.getFullYear()));
  const [periodMonth, setPeriodMonth] = useState(String(now.getMonth() + 1));
  const [runNotes, setRunNotes] = useState("");
  const [caEmpId, setCaEmpId] = useState("");
  const [caAmount, setCaAmount] = useState("");
  const [caInst, setCaInst] = useState("");
  const [caNotes, setCaNotes] = useState("");
  const [terFilter, setTerFilter] = useState("");

  const [detailCa, setDetailCa] = useState<CashAdvanceDto | null>(null);
  const [detailComp, setDetailComp] = useState<PayrollComponentDto | null>(null);
  const [detailTer, setDetailTer] = useState<TaxTerBracketDto | null>(null);
  const [editTer, setEditTer] = useState<TaxTerBracketDto | null>(null);
  const [editTerEnd, setEditTerEnd] = useState("");

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const allowed = activeRole === "OWNER" || activeRole === "HR_ADMIN";

  const empQ = useQuery({ queryKey: ["hr", "employees-opts", activeTenantId], queryFn: () => listEmployees(auth, { page: 1, per_page: 100, status: "ACTIVE" }), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "kasbon") });
  const runsQ = useQuery({ queryKey: ["hr", "payroll-runs", activeTenantId], queryFn: () => listPayrollRuns(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "runs") });
  const caQ = useQuery({ queryKey: ["hr", "cash-advances", activeTenantId], queryFn: () => listCashAdvances(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "kasbon") });
  const compQ = useQuery({ queryKey: ["hr", "payroll-components", activeTenantId], queryFn: () => listPayrollComponents(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "components") });
  const terQ = useQuery({ queryKey: ["hr", "ter-brackets", activeTenantId, terFilter], queryFn: () => listTerBrackets(auth, terFilter || undefined), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "ter") });

  const genRun = useMutation({
    mutationFn: () =>
      createPayrollRun(auth, {
        period_year: Number(periodYear),
        period_month: Number(periodMonth),
        notes: runNotes.trim() || undefined,
        idempotency_key: `pr-${periodYear}-${periodMonth}-${Date.now()}`,
      }),
    onSuccess: (res) => {
      setRunNotes("");
      setFeedback({ kind: "success", text: `Draft payroll ${res.data.run.period_year}-${String(res.data.run.period_month).padStart(2, "0")} dihitung (${res.data.items.length} karyawan).` });
      void qc.invalidateQueries({ queryKey: ["hr", "payroll-runs"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghitung payroll." }),
  });

  const addCa = useMutation({
    mutationFn: () => createCashAdvance(auth, { employee_id: caEmpId, amount: caAmount, installment_amount: caInst, notes: caNotes.trim() || undefined, idempotency_key: `ca-${caEmpId}-${Date.now()}` }),
    onSuccess: () => {
      setCaAmount("");
      setCaInst("");
      setCaNotes("");
      setFeedback({ kind: "success", text: "Pengajuan kasbon dibuat." });
      void qc.invalidateQueries({ queryKey: ["hr", "cash-advances"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membuat kasbon." }),
  });

  const disbCa = useMutation({
    mutationFn: (id: string) => disburseCashAdvance(auth, id),
    onSuccess: () => {
      setFeedback({ kind: "success", text: "Kasbon dicairkan sebagai piutang karyawan." });
      void qc.invalidateQueries({ queryKey: ["hr", "cash-advances"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mencairkan kasbon." }),
  });

  const patchTer = useMutation({
    mutationFn: () => updateTerBracket(auth, editTer!.id, { effective_to: editTerEnd || null, clear_effective_to: !editTerEnd }),
    onSuccess: () => {
      setEditTer(null);
      setFeedback({ kind: "success", text: "Masa berlaku tarif TER kustom diperbarui." });
      void qc.invalidateQueries({ queryKey: ["hr", "ter-brackets"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memperbarui tarif TER." }),
  });

  const runRows = (runsQ.data?.data ?? []) as RunRow[];
  const caRows = (caQ.data?.data ?? []) as CaRow[];
  const inputCls = "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm";

  const runCols: CraftTableProps<RunRow>["columns"] = [
    { key: "period_month", label_id: "Periode", label_en: "Period", render: (_v, r) => (<Link href={`/hr/payroll/${r.id}`} className="font-mono text-xs font-bold text-[var(--primary)] underline">{r.period_year}-{String(r.period_month).padStart(2, "0")} ({r.run_kind})</Link>) },
    { key: "posting_mode_snapshot", label_id: "Mode Posting", label_en: "Posting", render: (v) => <StatusBadge label={String(v)} tone="info" /> },
    { key: "total_gross", label_id: "Total Bruto", label_en: "Gross", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "total_net_pay", label_id: "Take Home Pay", label_en: "Net", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v))}</span> },
    { key: "status", label_id: "Status", label_en: "Status", render: (v) => <StatusBadge label={String(v)} tone={RUN_TONE[String(v)] ?? "neutral"} dot /> },
  ];

  const caCols: CraftTableProps<CaRow>["columns"] = [
    { key: "employee_name", label_id: "Karyawan", label_en: "Employee", render: (_v, r) => (<div><p className="text-xs font-bold">{r.employee_name}</p><p className="font-mono text-[11px] text-[var(--text-muted)]">{r.employee_code}</p></div>) },
    { key: "amount", label_id: "Nominal", label_en: "Amount", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "remaining_balance", label_id: "Sisa Piutang", label_en: "Balance", align: "right", render: (v) => <span className="font-mono text-xs font-semibold tabular-nums">{formatIdr(String(v))}</span> },
    { key: "installment_amount", label_id: "Cicilan/Bln", label_en: "Installment", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "status", label_id: "Status", label_en: "Status", render: (v) => <StatusBadge label={String(v)} tone={v === "REPAID" ? "success" : v === "DISBURSED" ? "warning" : "neutral"} dot /> },
  ];

  const compCols: CraftTableProps<CompRow>["columns"] = [
    { key: "code", label_id: "Kode", label_en: "Code", render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span> },
    { key: "name", label_id: "Nama Komponen", label_en: "Name" },
    { key: "component_type", label_id: "Jenis", label_en: "Kind", render: (v) => <StatusBadge label={String(v)} tone={v === "EARNING" ? "success" : v === "COMPANY_CONTRIBUTION" ? "info" : "warning"} /> },
    { key: "rate_percent", label_id: "Tarif / Tetap", label_en: "Rate", align: "right", render: (_v, r) => <span className="font-mono text-xs tabular-nums">{r.rate_percent ? `${r.rate_percent}%` : r.fixed_amount ? formatIdr(r.fixed_amount) : "-"}</span> },
    { key: "wage_cap_amount", label_id: "Plafon Upah", label_en: "Cap", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{v ? formatIdr(String(v)) : "Tanpa plafon"}</span> },
    { key: "is_active", label_id: "Status", label_en: "Status", render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot /> },
  ];

  const terCols: CraftTableProps<TerRow>["columns"] = [
    { key: "ter_category", label_id: "Kategori", label_en: "Cat", render: (v) => <StatusBadge label={`TER ${String(v)}`} tone="info" /> },
    { key: "gross_min", label_id: "Bruto Min", label_en: "Min", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "gross_max", label_id: "Bruto Maks", label_en: "Max", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{v ? formatIdr(String(v)) : "Ke atas"}</span> },
    { key: "rate_percent", label_id: "Tarif Efektif", label_en: "Rate", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{String(v)}%</span> },
    { key: "tenant_id", label_id: "Sumber", label_en: "Source", render: (v) => <StatusBadge label={v ? "Kustom" : "Nasional"} tone={v ? "info" : "neutral"} /> },
  ];

  return (
    <HrPageShell
      title="Kasbon & Payroll"
      subtitle="BPJS berplafon dinamis, PPh 21 TER PP 58/2023 + true-up Pasal 17 Desember/resign, & slip gaji PDF privat."
      requiredTier="FULL"
    >
      {!allowed ? (
        <SurfaceCard className="text-sm text-[var(--text-muted)]">
          Modul penggajian &amp; kasbon hanya dapat diakses oleh <strong>Pemilik Usaha</strong> atau <strong>Admin SDM &amp; HR</strong>.
        </SurfaceCard>
      ) : (
        <div className="space-y-4">
          <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
          <CraftSlidingTabs
            tabs={[
              { id: "runs" as const, label: "Payroll Runs" },
              { id: "kasbon" as const, label: "Kasbon Karyawan" },
              { id: "components" as const, label: "Komponen BPJS & Gaji" },
              { id: "ter" as const, label: "Tabel TER PP 58/2023" },
            ]}
            activeId={tab}
            ariaLabel="Tab Kasbon dan Payroll"
            onChange={setTab}
          />

          {tab === "runs" ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <StatCard label="Total Payroll Run" value={runRows.length} tone="neutral" loading={runsQ.isLoading} />
                <StatCard label="Sudah PAID" value={runRows.filter((r) => r.status === "PAID").length} tone="success" loading={runsQ.isLoading} />
                <StatCard label="Menunggu Approval/Bayar" value={runRows.filter((r) => r.status !== "PAID").length} tone="warning" loading={runsQ.isLoading} />
              </div>
              <SurfaceCard className="space-y-3">
                <h2 className="text-sm font-bold">Hitung Draft Payroll Bulanan</h2>
                <form onSubmit={(e: FormEvent) => { e.preventDefault(); genRun.mutate(); }} className="grid gap-3 md:grid-cols-4 md:items-end">
                  <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Tahun</span><input type="number" min="2020" max="2100" value={periodYear} onChange={(e) => setPeriodYear(e.target.value)} className={`${inputCls} font-mono tabular-nums`} /></label>
                  <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Bulan (1–12)</span><input type="number" min="1" max="12" value={periodMonth} onChange={(e) => setPeriodMonth(e.target.value)} className={`${inputCls} font-mono tabular-nums`} /></label>
                  <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Catatan</span><input value={runNotes} onChange={(e) => setRunNotes(e.target.value)} placeholder="Contoh: Gaji Desember + true-up" className={inputCls} /></label>
                  <ActionButton type="submit" disabled={genRun.isPending}>Hitung Draft Payroll</ActionButton>
                </form>
              </SurfaceCard>
              {runsQ.isError ? <ErrorState message={runsQ.error.message} onRetry={() => void runsQ.refetch()} /> : null}
              <CraftTable<RunRow> tableId="hr-payroll-runs" tier="enterprise" language="id" data={runRows} columns={runCols} isLoading={runsQ.isLoading} emptyMessage="Belum ada payroll run." enableRowDuplicate={false} enableAuditDrawer={false} onRowClick={(r) => router.push(`/hr/payroll/${r.id}`)} onRefresh={() => void runsQ.refetch()} actions={(r) => <RowActions onView={() => router.push(`/hr/payroll/${r.id}`)} viewLabel={`Detail payroll ${r.period_year}-${r.period_month}`} />} />
            </div>
          ) : null}

          {tab === "kasbon" ? (
            <div className="space-y-4">
              <SurfaceCard className="space-y-3">
                <h2 className="text-sm font-bold">Buat Kasbon Baru (Dicatat sebagai Piutang Karyawan)</h2>
                {empQ.isError ? <ErrorState message={empQ.error.message} onRetry={() => void empQ.refetch()} /> : null}
                <form onSubmit={(e: FormEvent) => { e.preventDefault(); addCa.mutate(); }} className="grid gap-3 md:grid-cols-5 md:items-end">
                  <CraftSelect id="ca-emp" label="Karyawan" value={caEmpId} onChange={setCaEmpId} placeholder="Pilih Karyawan" options={(empQ.data?.data ?? []).map((e) => ({ value: e.id, label: `${e.employee_code} — ${e.full_name}` }))} />
                  <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Nominal (Rp)</span><input required type="number" min="1" value={caAmount} onChange={(e) => setCaAmount(e.target.value)} className={`${inputCls} font-mono tabular-nums`} /></label>
                  <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Cicilan/Bulan (Rp)</span><input required type="number" min="1" value={caInst} onChange={(e) => setCaInst(e.target.value)} className={`${inputCls} font-mono tabular-nums`} /></label>
                  <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Catatan</span><input value={caNotes} onChange={(e) => setCaNotes(e.target.value)} className={inputCls} /></label>
                  <ActionButton type="submit" disabled={addCa.isPending || !caEmpId}>Simpan</ActionButton>
                </form>
              </SurfaceCard>
              {caQ.isError ? <ErrorState message={caQ.error.message} onRetry={() => void caQ.refetch()} /> : null}
              <CraftTable<CaRow> tableId="hr-cash-advances" tier="enterprise" language="id" data={caRows} columns={caCols} isLoading={caQ.isLoading} emptyMessage="Belum ada kasbon karyawan." enableRowDuplicate={false} enableAuditDrawer={false} onRowClick={(r) => setDetailCa(r)} onRefresh={() => void caQ.refetch()} actions={(r) => <RowActions onView={() => setDetailCa(r)} viewLabel={`Detail kasbon ${r.employee_name}`} primaryAction={r.status === "PENDING" ? <ActionButton variant="secondary" onClick={() => disbCa.mutate(r.id)} className="h-8 rounded-lg px-2.5 text-[11px]">Cairkan</ActionButton> : null} />} />
            </div>
          ) : null}

          {tab === "components" ? (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Link href="/hr/payroll/components/create" className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90">
                  + Tambah Komponen BPJS / Gaji
                </Link>
              </div>
              {compQ.isError ? <ErrorState message={compQ.error.message} onRetry={() => void compQ.refetch()} /> : null}
              <CraftTable<CompRow> tableId="hr-payroll-components" tier="enterprise" language="id" data={(compQ.data?.data ?? []) as CompRow[]} columns={compCols} isLoading={compQ.isLoading} emptyMessage="Belum ada komponen payroll." enableRowDuplicate={false} enableAuditDrawer={false} onRowClick={(r) => setDetailComp(r)} onRefresh={() => void compQ.refetch()} actions={(r) => <RowActions onView={() => setDetailComp(r)} viewLabel={`Detail ${r.code}`} onEdit={() => router.push(`/hr/payroll/components/${r.id}/edit`)} editLabel={`Edit ${r.code}`} />} />
            </div>
          ) : null}

          {tab === "ter" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {["", "A", "B", "C"].map((cat) => (
                  <ActionButton key={cat || "ALL"} variant={terFilter === cat ? "primary" : "secondary"} onClick={() => setTerFilter(cat)}>
                    {cat ? `Kategori ${cat}` : "Semua (A/B/C)"}
                  </ActionButton>
                ))}
              </div>
              {terQ.isError ? <ErrorState message={terQ.error.message} onRetry={() => void terQ.refetch()} /> : null}
              <CraftTable<TerRow> tableId="hr-ter-brackets" tier="enterprise" language="id" data={(terQ.data?.data ?? []) as TerRow[]} columns={terCols} isLoading={terQ.isLoading} emptyMessage="Tabel TER kosong." enableRowDuplicate={false} enableAuditDrawer={false} onRowClick={(r) => setDetailTer(r)} onRefresh={() => void terQ.refetch()} actions={(r) => <RowActions onView={() => setDetailTer(r)} viewLabel={`Detail TER ${r.ter_category}`} onEdit={() => { setEditTer(r); setEditTerEnd(r.effective_to ?? ""); }} editLabel="Atur masa berlaku" editDisabled={!r.tenant_id} editDisabledReason="Regulasi nasional PP 58/2023 terkunci" />} />
            </div>
          ) : null}

          <CashAdvanceDetailDrawer item={detailCa} onClose={() => setDetailCa(null)} />
          <TerBracketDetailDrawer item={detailTer} onClose={() => setDetailTer(null)} />

          <DetailDrawer
            open={Boolean(detailComp)}
            onClose={() => setDetailComp(null)}
            maxWidthClass="max-w-md"
            title={detailComp ? `${detailComp.code} — ${detailComp.name}` : "Detail Komponen"}
            footer={detailComp ? <Link href={`/hr/payroll/components/${detailComp.id}/edit`} className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)]">Edit Komponen</Link> : null}
          >
            {detailComp ? (
              <DetailKeyValueGrid items={[
                { label: "Jenis", value: detailComp.component_type },
                { label: "Kena Pajak", value: detailComp.is_taxable ? "Ya" : "Tidak" },
                { label: "Tarif (%)", value: detailComp.rate_percent ? `${detailComp.rate_percent}%` : null, mono: true },
                { label: "Nominal Tetap", value: detailComp.fixed_amount ? formatIdr(detailComp.fixed_amount) : null, mono: true },
                { label: "Plafon Upah", value: detailComp.wage_cap_amount ? formatIdr(detailComp.wage_cap_amount) : "Tanpa plafon", mono: true },
                { label: "Status", value: detailComp.is_active ? "Aktif" : "Nonaktif" },
                { label: "Berlaku Mulai", value: detailComp.effective_from, mono: true },
                { label: "Berlaku Sampai", value: detailComp.effective_to ?? "Masih berlaku", mono: true },
              ]} />
            ) : null}
          </DetailDrawer>

          <DetailDrawer open={Boolean(editTer)} onClose={() => setEditTer(null)} maxWidthClass="max-w-sm" title="Atur Masa Berlaku TER Kustom">
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); patchTer.mutate(); }} className="space-y-3">
              <div className="space-y-1 text-xs font-semibold">
                <label htmlFor="ter-end" className="block">Berlaku Sampai (kosongkan jika aktif)</label>
                <CraftDateInput id="ter-end" value={editTerEnd} onChange={setEditTerEnd} />
              </div>
              <div className="flex justify-end gap-2">
                <ActionButton type="button" variant="secondary" onClick={() => setEditTer(null)}>Batal</ActionButton>
                <ActionButton type="submit" disabled={patchTer.isPending}>Simpan</ActionButton>
              </div>
            </form>
          </DetailDrawer>
        </div>
      )}
    </HrPageShell>
  );
}
