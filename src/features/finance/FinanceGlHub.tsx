"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
  CraftSlidingTabs,
  ErrorState,
  formatIdr,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { getLocalTodayIso } from "@/lib/date-utils";
import {
  activateCutover,
  closePeriod,
  createJournal,
  deleteRecurringExpense,
  getCutover,
  getInventoryReconciliation,
  getTrialBalance,
  listCoa,
  listDepreciations,
  listJournals,
  listMappings,
  listPeriods,
  listRecurringExpenses,
  provisionGlCoa,
  reverseJournal,
  runMonthlyDepreciation,
  type AccountMappingRuleDto,
  type AssetDepreciationRunDto,
  type ChartOfAccountDto,
  type JournalEntryDto,
  type RecurringExpenseDto,
  type TrialBalanceRowDto,
} from "@/lib/finance-gl-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  AccountLedgerDrawer,
  DepreciationDetailDrawer,
  JournalDetailDrawer,
} from "./FinanceDetailDrawers";
import { CoaFormModal, MappingRuleModal } from "./FinanceGlModals";
import { FinancePageShell } from "./FinanceSubNav";

type TbRow = TrialBalanceRowDto & Record<string, unknown>;
type JeRow = JournalEntryDto & Record<string, unknown>;
type CoaRow = ChartOfAccountDto & Record<string, unknown>;
type MapRow = AccountMappingRuleDto & Record<string, unknown>;
type DepRow = AssetDepreciationRunDto & Record<string, unknown>;
type RecRow = RecurringExpenseDto & Record<string, unknown>;

const GL_TABS = new Set(["tb", "journals", "coa", "cutover", "assets"]);
type GlTabKey = "tb" | "journals" | "coa" | "cutover" | "assets";

export function FinanceGlHub() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const initialTabRaw = searchParams.get("tab") ?? "";
  const initialTab: GlTabKey = GL_TABS.has(initialTabRaw) ? (initialTabRaw as GlTabKey) : "tb";
  const [tab, setTab] = useState<GlTabKey>(initialTab);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  useEffect(() => {
    const q = searchParams.get("tab") ?? "";
    if (GL_TABS.has(q) && q !== tab) setTab(q as GlTabKey);
  }, [searchParams, tab]);

  const handleSelectGlTab = (next: GlTabKey) => {
    setTab(next);
    router.replace(next === "tb" ? "/finance/gl" : `/finance/gl?tab=${next}`, { scroll: false });
  };

  const [jDate, setJDate] = useState(() => getLocalTodayIso());
  const [jDesc, setJDesc] = useState("");
  const [drAcc, setDrAcc] = useState("");
  const [crAcc, setCrAcc] = useState("");
  const [jAmount, setJAmount] = useState("");
  const [cutCash, setCutCash] = useState("0");
  const [cutDate, setCutDate] = useState(() => getLocalTodayIso());

  const [detailJe, setDetailJe] = useState<JournalEntryDto | null>(null);
  const [detailTb, setDetailTb] = useState<TrialBalanceRowDto | null>(null);
  const [detailDep, setDetailDep] = useState<AssetDepreciationRunDto | null>(null);
  const [depYear, setDepYear] = useState(() => String(now.getFullYear()));
  const [depMonth, setDepMonth] = useState(() => String(now.getMonth() + 1));
  const [coaModalOpen, setCoaModalOpen] = useState(false);
  const [editingCoa, setEditingCoa] = useState<ChartOfAccountDto | null>(null);
  const [editingMap, setEditingMap] = useState<AccountMappingRuleDto | null>(null);
  const [delRec, setDelRec] = useState<RecurringExpenseDto | null>(null);
  const now = new Date();

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const allowed = activeRole === "OWNER" || activeRole === "FINANCE_ADMIN";

  const tbQ = useQuery({ queryKey: ["fin-gl", "tb", activeTenantId], queryFn: () => getTrialBalance(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "tb") });
  const reconQ = useQuery({ queryKey: ["fin-gl", "inv-recon", activeTenantId], queryFn: () => getInventoryReconciliation(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "tb") });
  const jeQ = useQuery({ queryKey: ["fin-gl", "journals", activeTenantId], queryFn: () => listJournals(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "journals") });
  const coaQ = useQuery({ queryKey: ["fin-gl", "coa", activeTenantId], queryFn: () => listCoa(auth), enabled: Boolean(accessToken && activeTenantId && allowed && (tab === "coa" || tab === "journals")) });
  const mapQ = useQuery({ queryKey: ["fin-gl", "mappings", activeTenantId], queryFn: () => listMappings(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "coa") });
  const cutQ = useQuery({ queryKey: ["fin-gl", "cutover", activeTenantId], queryFn: () => getCutover(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "cutover") });
  const perQ = useQuery({ queryKey: ["fin-gl", "periods", activeTenantId], queryFn: () => listPeriods(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "cutover") });
  const depQ = useQuery({ queryKey: ["fin-gl", "dep", activeTenantId], queryFn: () => listDepreciations(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "assets") });
  const recQ = useQuery({ queryKey: ["fin-gl", "rec", activeTenantId], queryFn: () => listRecurringExpenses(auth), enabled: Boolean(accessToken && activeTenantId && allowed && tab === "assets") });

  const provMut = useMutation({
    mutationFn: () => provisionGlCoa(auth),
    onSuccess: (r) => {
      setFeedback({ kind: "success", text: `CoA bakery (${r.data.accounts_count} akun) & 16 aturan mapping siap.` });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal provisioning CoA." }),
  });

  const addJe = useMutation({
    mutationFn: () =>
      createJournal(auth, {
        entry_date: jDate,
        entry_source: "MANUAL",
        description: jDesc.trim(),
        post_immediately: true,
        idempotency_key: `je-${Date.now()}`,
        lines: [
          { account_id: drAcc, debit: jAmount, credit: "0" },
          { account_id: crAcc, debit: "0", credit: jAmount },
        ],
      }),
    onSuccess: () => {
      setJDesc("");
      setJAmount("");
      setFeedback({ kind: "success", text: "Jurnal berimbang diposting ke Buku Besar." });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memposting jurnal." }),
  });

  const revJe = useMutation({
    mutationFn: (id: string) => reverseJournal(auth, id),
    onSuccess: () => {
      setDetailJe(null);
      setFeedback({ kind: "success", text: "Jurnal pembalik (reversal) dibuat." });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membalik jurnal." }),
  });

  const cutMut = useMutation({
    mutationFn: () =>
      activateCutover(auth, {
        period_year: Number(cutDate.slice(0, 4)),
        period_month: Number(cutDate.slice(5, 7)),
        cutover_date: cutDate,
        opening_cash_balance: cutCash,
        idempotency_key: `cutover-${cutDate}`,
      }),
    onSuccess: () => {
      setFeedback({ kind: "success", text: "Cutover GL aktif & jurnal saldo awal diposting." });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mengaktifkan cutover." }),
  });

  const closeMut = useMutation({
    mutationFn: (id: string) => closePeriod(auth, id),
    onSuccess: () => {
      setFeedback({ kind: "success", text: "Periode fiskal ditutup (CLOSED)." });
      void qc.invalidateQueries({ queryKey: ["fin-gl", "periods"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menutup periode." }),
  });

  const depMut = useMutation({
    mutationFn: () => runMonthlyDepreciation(auth, { period_year: Number(depYear), period_month: Number(depMonth) }),
    onSuccess: (r) => {
      setFeedback({ kind: "success", text: `Penyusutan ${depYear}-${depMonth.padStart(2, "0")} diproses untuk ${r.data.processed_assets} aset.` });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memproses penyusutan." }),
  });

  const rmRec = useMutation({
    mutationFn: (id: string) => deleteRecurringExpense(auth, id),
    onSuccess: () => {
      setDelRec(null);
      setFeedback({ kind: "success", text: "Beban rutin berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["fin-gl", "rec"] });
    },
    onError: (e) => {
      setDelRec(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus beban rutin." });
    },
  });

  const tbCols: CraftTableProps<TbRow>["columns"] = [
    { key: "code", label_id: "Kode", label_en: "Code", render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span> },
    { key: "name", label_id: "Nama Akun", label_en: "Name" },
    { key: "account_type", label_id: "Tipe", label_en: "Type", render: (v) => <StatusBadge label={String(v)} tone="neutral" /> },
    { key: "total_debit", label_id: "Total Debit", label_en: "Dr", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "total_credit", label_id: "Total Kredit", label_en: "Cr", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "ending_balance", label_id: "Saldo Akhir", label_en: "Balance", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v))}</span> },
  ];

  const jeCols: CraftTableProps<JeRow>["columns"] = [
    { key: "entry_no", label_id: "No. Jurnal", label_en: "No", render: (v) => <span className="font-mono text-xs font-bold">{String(v)}</span> },
    { key: "entry_date", label_id: "Tanggal", label_en: "Date" },
    { key: "entry_source", label_id: "Sumber", label_en: "Source", render: (v) => <StatusBadge label={String(v)} tone="info" /> },
    { key: "description", label_id: "Keterangan", label_en: "Desc" },
    { key: "status", label_id: "Status", label_en: "Status", render: (v) => <StatusBadge label={String(v)} tone={v === "POSTED" ? "success" : v === "REVERSED" ? "warning" : "neutral"} dot /> },
  ];

  const coaCols: CraftTableProps<CoaRow>["columns"] = [
    { key: "code", label_id: "Kode", label_en: "Code", render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span> },
    { key: "name", label_id: "Nama Akun", label_en: "Name" },
    { key: "account_type", label_id: "Tipe", label_en: "Type" },
    { key: "normal_balance", label_id: "Saldo Normal", label_en: "Normal" },
    { key: "is_system_account", label_id: "Sifat", label_en: "Kind", render: (_v, r) => <StatusBadge label={r.is_system_account ? "Sistem" : r.is_active ? "Kustom" : "Nonaktif"} tone={r.is_system_account ? "neutral" : r.is_active ? "success" : "warning"} /> },
  ];

  const mapCols: CraftTableProps<MapRow>["columns"] = [
    { key: "event_type", label_id: "Event Bisnis", label_en: "Event", render: (v) => <span className="font-mono text-xs font-bold">{String(v)}</span> },
    { key: "debit_account_code", label_id: "Debit", label_en: "Dr", render: (_v, r) => <span className="text-xs">{r.debit_account_code} — {r.debit_account_name}</span> },
    { key: "credit_account_code", label_id: "Kredit", label_en: "Cr", render: (_v, r) => <span className="text-xs">{r.credit_account_code} — {r.credit_account_name}</span> },
  ];

  const depCols: CraftTableProps<DepRow>["columns"] = [
    { key: "asset_name", label_id: "Aset CapEx", label_en: "Asset" },
    { key: "period_month", label_id: "Periode", label_en: "Period", render: (_v, r) => <span className="font-mono text-xs">{r.period_year}-{String(r.period_month).padStart(2, "0")}</span> },
    { key: "amount", label_id: "Penyusutan", label_en: "Amount", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
  ];

  const recCols: CraftTableProps<RecRow>["columns"] = [
    { key: "name", label_id: "Nama Beban Rutin", label_en: "Name" },
    { key: "category_name", label_id: "Kategori", label_en: "Category" },
    { key: "cadence", label_id: "Siklus", label_en: "Cadence", render: (v) => <StatusBadge label={String(v)} tone="info" /> },
    { key: "amount", label_id: "Nominal", label_en: "Amount", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "next_run_date", label_id: "Jatuh Tempo", label_en: "Next" },
    { key: "is_active", label_id: "Status", label_en: "Status", render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot /> },
  ];

  const coaList = coaQ.data?.data ?? [];
  const accOpts = coaList.map((a) => ({ value: a.id, label: `${a.code} — ${a.name}` }));
  const inputCls = "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm";

  return (
    <FinancePageShell
      title="Akuntansi Double-Entry GL"
      subtitle="Neraca saldo, jurnal berimbang otomatis (dompet PRIBADI terisolasi mutlak), cutover LITE→FULL, & penyusutan aset."
      requiredTier="FULL"
    >
      {!allowed ? (
        <SurfaceCard className="text-sm text-[var(--text-muted)]">
          Buku Besar hanya dapat diakses oleh <strong>Pemilik Usaha</strong> atau <strong>Admin Keuangan</strong>.
        </SurfaceCard>
      ) : (
        <div className="space-y-4">
          <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
          <CraftSlidingTabs
            tabs={[
              { id: "tb" as const, label: "Neraca Saldo" },
              { id: "journals" as const, label: "Jurnal GL" },
              { id: "coa" as const, label: "CoA & 16 Mapping" },
              { id: "cutover" as const, label: "Cutover & Periode" },
              { id: "assets" as const, label: "Penyusutan & Rutin" },
            ]}
            activeId={tab}
            ariaLabel="Tab Akuntansi GL"
            onChange={handleSelectGlTab}
          />

          {tab === "tb" ? (
            <div className="space-y-4">
              {reconQ.data?.data ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <StatCard label="Nilai Persediaan FEFO" value={formatIdr(reconQ.data.data.inventory_lots_value)} tone="neutral" />
                  <StatCard label="Saldo GL Akun 1300" value={formatIdr(reconQ.data.data.gl_inventory_balance)} tone="info" />
                  <StatCard label="Selisih Persediaan ↔ GL" value={formatIdr(reconQ.data.data.variance)} tone={reconQ.data.data.variance === "0" || reconQ.data.data.variance === "0.0000" ? "success" : "warning"} />
                </div>
              ) : null}
              {tbQ.isError ? <ErrorState message={tbQ.error.message} onRetry={() => void tbQ.refetch()} /> : null}
              <CraftTable<TbRow> tableId="fin-gl-tb" tier="enterprise" language="id" data={(tbQ.data?.data ?? []) as TbRow[]} columns={tbCols} isLoading={tbQ.isLoading} emptyMessage="Belum ada akun CoA. Buka tab CoA & 16 Mapping untuk provisioning." enableExport exportFilename="craftelist-trial-balance" enableRowDuplicate={false} enableAuditDrawer={false} onRowClick={(r) => setDetailTb(r)} onRefresh={() => void tbQ.refetch()} actions={(r) => <RowActions onView={() => setDetailTb(r)} viewLabel={`Buku besar ${r.code}`} />} />
            </div>
          ) : null}

          {tab === "journals" ? (
            <div className="space-y-4">
              <SurfaceCard className="space-y-3">
                <h2 className="text-sm font-bold">Posting Jurnal Manual Berimbang (Bisnis Saja)</h2>
                {coaQ.isError ? <ErrorState message={coaQ.error.message} onRetry={() => void coaQ.refetch()} /> : null}
                <form onSubmit={(e: FormEvent) => { e.preventDefault(); addJe.mutate(); }} className="grid gap-3 md:grid-cols-5 md:items-end">
                  <div className="space-y-1 text-xs"><label htmlFor="je-d" className="block font-semibold text-[var(--text-muted)]">Tanggal</label><CraftDateInput id="je-d" value={jDate} onChange={setJDate} /></div>
                  <CraftSelect id="je-dr" label="Akun Debit" value={drAcc} onChange={setDrAcc} placeholder="Pilih Debit" options={accOpts} />
                  <CraftSelect id="je-cr" label="Akun Kredit" value={crAcc} onChange={setCrAcc} placeholder="Pilih Kredit" options={accOpts} />
                  <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Nominal (Rp)</span><input required type="number" min="1" value={jAmount} onChange={(e) => setJAmount(e.target.value)} className={`${inputCls} font-mono tabular-nums`} /></label>
                  <ActionButton type="submit" disabled={addJe.isPending || !drAcc || !crAcc || !jDesc.trim()}>Posting</ActionButton>
                  <label className="space-y-1 text-xs md:col-span-5"><span className="font-semibold text-[var(--text-muted)]">Keterangan Jurnal</span><input required value={jDesc} onChange={(e) => setJDesc(e.target.value)} placeholder="Contoh: Setoran modal pemilik ke rekening usaha" className={inputCls} /></label>
                </form>
              </SurfaceCard>
              {jeQ.isError ? <ErrorState message={jeQ.error.message} onRetry={() => void jeQ.refetch()} /> : null}
              <CraftTable<JeRow> tableId="fin-gl-journals" tier="enterprise" language="id" data={(jeQ.data?.data ?? []) as JeRow[]} columns={jeCols} isLoading={jeQ.isLoading} emptyMessage="Belum ada jurnal diposting." enableRowDuplicate={false} enableAuditDrawer={false} onRowClick={(r) => setDetailJe(r)} onRefresh={() => void jeQ.refetch()} actions={(r) => <RowActions onView={() => setDetailJe(r)} viewLabel={`Lihat baris Dr/Cr ${r.entry_no}`} primaryAction={r.status === "POSTED" ? <ActionButton variant="secondary" onClick={() => revJe.mutate(r.id)} className="h-8 rounded-lg px-2.5 text-[11px]">Reversal</ActionButton> : null} />} />
            </div>
          ) : null}

          {tab === "coa" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-end gap-2">
                <ActionButton variant="secondary" onClick={() => { setEditingCoa(null); setCoaModalOpen(true); }}>+ Tambah Akun Kustom</ActionButton>
                <ActionButton disabled={provMut.isPending} onClick={() => provMut.mutate()}>Provision CoA Standar Bakery &amp; 16 Mapping</ActionButton>
              </div>
              {coaQ.isError ? <ErrorState message={coaQ.error.message} onRetry={() => void coaQ.refetch()} /> : null}
              <CraftTable<CoaRow> tableId="fin-gl-coa" tier="enterprise" language="id" data={coaList as CoaRow[]} columns={coaCols} isLoading={coaQ.isLoading} emptyMessage="Belum ada Bagan Akun." enableRowDuplicate={false} enableAuditDrawer={false} onRefresh={() => void coaQ.refetch()} actions={(r) => <RowActions onEdit={() => { setEditingCoa(r); setCoaModalOpen(true); }} editLabel={`Edit akun ${r.code}`} />} />
              {mapQ.isError ? <ErrorState message={mapQ.error.message} onRetry={() => void mapQ.refetch()} /> : null}
              <CraftTable<MapRow> tableId="fin-gl-maps" tier="enterprise" language="id" data={(mapQ.data?.data ?? []) as MapRow[]} columns={mapCols} isLoading={mapQ.isLoading} emptyMessage="Belum ada aturan mapping." enableRowDuplicate={false} enableAuditDrawer={false} onRefresh={() => void mapQ.refetch()} actions={(r) => <RowActions onEdit={() => setEditingMap(r)} editLabel={`Ubah mapping ${r.event_type}`} />} />
            </div>
          ) : null}

          {tab === "cutover" ? (
            <div className="space-y-4">
              {cutQ.data?.data ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <StatCard label="Status Cutover GL" value={cutQ.data.data.gl_cutover_status} tone={cutQ.data.data.gl_cutover_status === "ACTIVE" ? "success" : "warning"} />
                  <StatCard label="Persediaan Lot FEFO" value={formatIdr(cutQ.data.data.inventory_lots_value)} tone="neutral" />
                  <StatCard label="Utang PO TEMPO" value={formatIdr(cutQ.data.data.unpaid_tempo_po_amount)} tone="warning" />
                  <StatCard label="Kasbon Karyawan Aktif" value={formatIdr(cutQ.data.data.active_cash_advances)} tone="info" />
                  <StatCard label="Gateway In-Transit (T+0)" value={formatIdr(cutQ.data.data.unsettled_gateway_amount)} tone="primary" />
                  <StatCard label="Total Aset CapEx" value={formatIdr(cutQ.data.data.capex_assets_cost)} tone="neutral" />
                </div>
              ) : null}
              <SurfaceCard className="space-y-3">
                <h2 className="text-sm font-bold">Aktifkan Cutover LITE → FULL</h2>
                <form onSubmit={(e: FormEvent) => { e.preventDefault(); cutMut.mutate(); }} className="grid gap-3 md:grid-cols-3 md:items-end">
                  <div className="space-y-1 text-xs"><label htmlFor="cut-dt" className="block font-semibold text-[var(--text-muted)]">Tanggal Cutover</label><CraftDateInput id="cut-dt" value={cutDate} onChange={setCutDate} /></div>
                  <label className="space-y-1 text-xs"><span className="font-semibold text-[var(--text-muted)]">Saldo Awal Kas Bisnis (Rp)</span><input required type="number" min="0" value={cutCash} onChange={(e) => setCutCash(e.target.value)} className={`${inputCls} font-mono tabular-nums`} /></label>
                  <ActionButton type="submit" disabled={cutMut.isPending}>Aktifkan Cutover GL</ActionButton>
                </form>
              </SurfaceCard>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(perQ.data?.data ?? []).map((p) => (
                  <SurfaceCard key={p.id} className="flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-mono font-bold">{p.period_year}-{String(p.period_month).padStart(2, "0")}</p>
                      <p className="text-[var(--text-muted)]">Cutover: {p.gl_cutover_status}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={p.status} tone={p.status === "OPEN" ? "success" : "danger"} />
                      {p.status === "OPEN" ? <ActionButton variant="secondary" onClick={() => closeMut.mutate(p.id)}>Tutup</ActionButton> : null}
                    </div>
                  </SurfaceCard>
                ))}
              </div>
            </div>
          ) : null}

          {tab === "assets" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="flex flex-wrap items-end gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="font-semibold text-[var(--text-muted)]">Tahun</span>
                    <input type="number" min="2020" max="2099" value={depYear} onChange={(e) => setDepYear(e.target.value)} className={`${inputCls} w-24 font-mono tabular-nums`} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[var(--text-muted)]">Bulan</span>
                    <input type="number" min="1" max="12" value={depMonth} onChange={(e) => setDepMonth(e.target.value)} className={`${inputCls} w-20 font-mono tabular-nums`} />
                  </label>
                  <Link href="/finance/capex?tab=depreciation" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold hover:bg-[var(--surface-elevated)]">Pratinjau di CapEx &amp; ROI →</Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href="/finance/gl/recurring/create" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold hover:bg-[var(--surface-elevated)]">+ Tambah Beban Rutin</Link>
                  <ActionButton disabled={depMut.isPending} onClick={() => depMut.mutate()}>Jalankan Penyusutan {depYear}-{depMonth.padStart(2, "0")}</ActionButton>
                </div>
              </div>
              {depQ.isError ? <ErrorState message={depQ.error.message} onRetry={() => void depQ.refetch()} /> : null}
              <CraftTable<DepRow> tableId="fin-gl-dep" tier="enterprise" language="id" data={(depQ.data?.data ?? []) as DepRow[]} columns={depCols} isLoading={depQ.isLoading} emptyMessage="Belum ada riwayat penyusutan aset." enableRowDuplicate={false} enableAuditDrawer={false} onRowClick={(r) => setDetailDep(r)} onRefresh={() => void depQ.refetch()} actions={(r) => <RowActions onView={() => setDetailDep(r)} viewLabel="Lihat detail penyusutan" />} />
              {recQ.isError ? <ErrorState message={recQ.error.message} onRetry={() => void recQ.refetch()} /> : null}
              <CraftTable<RecRow> tableId="fin-gl-rec" tier="enterprise" language="id" data={(recQ.data?.data ?? []) as RecRow[]} columns={recCols} isLoading={recQ.isLoading} emptyMessage="Belum ada beban rutin terdaftar." enableRowDuplicate={false} enableAuditDrawer={false} onRefresh={() => void recQ.refetch()} actions={(r) => <RowActions onEdit={() => router.push(`/finance/gl/recurring/${r.id}/edit`)} editLabel={`Edit ${r.name}`} onDelete={() => setDelRec(r)} deleteLabel={`Hapus ${r.name}`} />} />
            </div>
          ) : null}

          <JournalDetailDrawer entry={detailJe} onClose={() => setDetailJe(null)} onReverse={(id) => revJe.mutate(id)} reversing={revJe.isPending} />
          <AccountLedgerDrawer auth={auth} account={detailTb} onClose={() => setDetailTb(null)} />
          <DepreciationDetailDrawer run={detailDep} onClose={() => setDetailDep(null)} />
          <CoaFormModal auth={auth} open={coaModalOpen} editing={editingCoa} accounts={coaList} onClose={() => setCoaModalOpen(false)} onFeedback={setFeedback} />
          <MappingRuleModal auth={auth} mapping={editingMap} accounts={coaList} onClose={() => setEditingMap(null)} onFeedback={setFeedback} />
          <ConfirmDialog open={Boolean(delRec)} title="Hapus Beban Rutin?" description={delRec ? `Beban rutin "${delRec.name}" akan dinonaktifkan.` : ""} confirmLabel="Ya, Hapus" danger loading={rmRec.isPending} onCancel={() => setDelRec(null)} onConfirm={() => delRec && rmRec.mutate(delRec.id)} />
        </div>
      )}
    </FinancePageShell>
  );
}
