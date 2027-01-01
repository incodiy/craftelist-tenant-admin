"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSelect,
  CraftSlidingTabs,
  ErrorState,
  formatIdr,
  Maximize2,
  Minimize2,
  RefreshCw,
  RowActions,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useGlPermissions } from "@/hooks/useGlPermissions";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { MONTH_OPTIONS } from "@/lib/capex-utils";
import {
  deleteDraftJournal,
  deleteRecurringExpense,
  listCoa,
  listDepreciations,
  listJournals,
  listMappings,
  listRecurringExpenses,
  postDraftJournal,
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
import {
  glAccountTypeLabel,
  glCadenceLabel,
  glEventLabel,
  glWiringMeta,
} from "@/lib/gl-utils";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  AccountLedgerDrawer,
  DepreciationDetailDrawer,
  JournalDetailDrawer,
} from "./FinanceDetailDrawers";
import { CoaFormModal, MappingRuleModal } from "./FinanceGlModals";
import { FinancePageShell } from "./FinanceSubNav";
import { GlCutoverPanel, GlYearEndClosingPanel } from "./gl/GlCutoverAndClosingPanels";
import { GlJournalsPanel } from "./gl/GlJournalsPanel";
import { GlReverseJournalModal } from "./gl/GlReverseJournalModal";
import { GlTrialBalancePanel } from "./gl/GlTrialBalancePanel";

type CoaRow = ChartOfAccountDto & Record<string, unknown>;
type MapRow = AccountMappingRuleDto & Record<string, unknown>;
type DepRow = AssetDepreciationRunDto & Record<string, unknown>;
type RecRow = RecurringExpenseDto & Record<string, unknown>;

const GL_TABS = new Set(["tb", "journals", "coa", "cutover", "closing", "assets"]);
type GlTabKey = "tb" | "journals" | "coa" | "cutover" | "closing" | "assets";

export function FinanceGlHub() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const { outletIdParam } = useActiveOutlet();
  const { isFullscreen, toggleFullscreen } = useFullscreen({
    nativeOnly: true,
    exitOnUnmount: false,
  });

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const perms = useGlPermissions(auth);
  const tz = useTenantTimezone(auth);

  const nowDate = new Date();
  const initialTabRaw = searchParams.get("tab") ?? "";
  const initialTab: GlTabKey = GL_TABS.has(initialTabRaw) ? (initialTabRaw as GlTabKey) : "tb";
  const [tab, setTab] = useState<GlTabKey>(initialTab);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [detailJe, setDetailJe] = useState<JournalEntryDto | null>(null);
  const [detailTb, setDetailTb] = useState<TrialBalanceRowDto | null>(null);
  const [detailDep, setDetailDep] = useState<AssetDepreciationRunDto | null>(null);
  const [reverseTarget, setReverseTarget] = useState<JournalEntryDto | null>(null);
  const [delDraftJe, setDelDraftJe] = useState<JournalEntryDto | null>(null);
  const [depYear, setDepYear] = useState(() => String(nowDate.getFullYear()));
  const [depMonth, setDepMonth] = useState(() => String(nowDate.getMonth() + 1));
  const [coaModalOpen, setCoaModalOpen] = useState(false);
  const [editingCoa, setEditingCoa] = useState<ChartOfAccountDto | null>(null);
  const [editingMap, setEditingMap] = useState<AccountMappingRuleDto | null>(null);
  const [delRec, setDelRec] = useState<RecurringExpenseDto | null>(null);
  const [postingId, setPostingId] = useState<string | null>(null);

  useEffect(() => {
    const q = searchParams.get("tab") ?? "";
    if (GL_TABS.has(q) && q !== tab) setTab(q as GlTabKey);
  }, [searchParams, tab]);

  const handleSelectGlTab = (next: GlTabKey) => {
    setTab(next);
    router.replace(next === "tb" ? "/finance/gl" : `/finance/gl?tab=${next}`, { scroll: false });
  };

  const coaQ = useQuery({ queryKey: ["fin-gl", "coa", activeTenantId], queryFn: () => listCoa(auth), enabled: Boolean(accessToken && activeTenantId && perms.canViewGl && tab === "coa") });
  const mapQ = useQuery({ queryKey: ["fin-gl", "mappings", activeTenantId], queryFn: () => listMappings(auth), enabled: Boolean(accessToken && activeTenantId && perms.canViewGl && tab === "coa") });
  const depQ = useQuery({ queryKey: ["fin-gl", "dep", activeTenantId], queryFn: () => listDepreciations(auth), enabled: Boolean(accessToken && activeTenantId && perms.canViewGl && tab === "assets") });
  const recQ = useQuery({ queryKey: ["fin-gl", "rec", activeTenantId], queryFn: () => listRecurringExpenses(auth), enabled: Boolean(accessToken && activeTenantId && perms.canViewGl && tab === "assets") });

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setFeedback(null);
    try {
      await Promise.all([
        qc.refetchQueries({ queryKey: ["fin-gl"], type: "active" }, { throwOnError: true }),
        qc.refetchQueries({ queryKey: ["rbac-me"], type: "active" }, { throwOnError: true }),
      ]);
      const ts = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setFeedback({ kind: "success", text: `Data Akuntansi GL diperbarui (${ts}).` });
    } catch (e) {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memuat ulang data GL." });
    } finally {
      setRefreshing(false);
    }
  }

  async function openJournalByNo(entryNo: string) {
    try {
      const res = await listJournals(auth, { search: entryNo, per_page: 5 });
      const found = res.data.find((j) => j.entry_no === entryNo) ?? res.data[0] ?? null;
      if (found) setDetailJe(found);
      else setFeedback({ kind: "error", text: `Jurnal ${entryNo} tidak ditemukan.` });
    } catch (e) {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memuat detail jurnal." });
    }
  }

  const provMut = useMutation({
    mutationFn: () => provisionGlCoa(auth),
    onSuccess: (r) => {
      setFeedback({ kind: "success", text: `CoA bakery (${r.data.accounts_count} akun) & 18 aturan mapping siap.` });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal provisioning CoA." }),
  });

  const postDraftMut = useMutation({
    mutationFn: (id: string) => {
      setPostingId(id);
      return postDraftJournal(auth, id);
    },
    onSuccess: () => {
      setPostingId(null);
      setDetailJe(null);
      setFeedback({ kind: "success", text: "Jurnal draf berhasil diposting ke Buku Besar." });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => {
      setPostingId(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memposting draf jurnal." });
    },
  });

  const delDraftMut = useMutation({
    mutationFn: (id: string) => deleteDraftJournal(auth, id),
    onSuccess: () => {
      setDelDraftJe(null);
      setDetailJe(null);
      setFeedback({ kind: "success", text: "Jurnal draf dihapus." });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => {
      setDelDraftJe(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus draf jurnal." });
    },
  });

  const revJe = useMutation({
    mutationFn: ({ id, reason, reversalDate }: { id: string; reason: string; reversalDate: string | null }) =>
      reverseJournal(auth, id, { reason, reversal_date: reversalDate }),
    onSuccess: () => {
      setReverseTarget(null);
      setDetailJe(null);
      setFeedback({ kind: "success", text: "Jurnal pembalik (reversal) dibuat & tercatat di log audit." });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membalik jurnal." });
    },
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

  const coaCols: CraftTableProps<CoaRow>["columns"] = [
    { key: "code", label_id: "Kode", label_en: "Code", render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span> },
    { key: "name", label_id: "Nama Akun", label_en: "Name" },
    { key: "account_type", label_id: "Tipe", label_en: "Type", render: (v) => <StatusBadge label={glAccountTypeLabel(String(v))} tone="neutral" /> },
    { key: "normal_balance", label_id: "Saldo Normal", label_en: "Normal", render: (v) => <span className="text-xs">{String(v) === "CREDIT" ? "Kredit" : "Debit"}</span> },
    { key: "is_system_account", label_id: "Sifat", label_en: "Kind", render: (_v, r) => <StatusBadge label={r.is_system_account ? "Sistem" : r.is_active ? "Kustom" : "Nonaktif"} tone={r.is_system_account ? "neutral" : r.is_active ? "success" : "warning"} /> },
  ];

  const mapCols: CraftTableProps<MapRow>["columns"] = [
    { key: "event_type", label_id: "Event Bisnis", label_en: "Event", render: (v) => <div><p className="text-xs font-semibold text-[var(--text)]">{glEventLabel(String(v))}</p><p className="font-mono text-[10px] text-[var(--text-muted)]">{String(v)}</p></div> },
    { key: "debit_account_code", label_id: "Debit", label_en: "Dr", render: (_v, r) => <span className="text-xs">{r.debit_account_code} — {r.debit_account_name}</span> },
    { key: "credit_account_code", label_id: "Kredit", label_en: "Cr", render: (_v, r) => <span className="text-xs">{r.credit_account_code} — {r.credit_account_name}</span> },
    { key: "wiring_status", label_id: "Integrasi", label_en: "Wiring", render: (v) => { const m = glWiringMeta(String(v ?? "")); return <StatusBadge label={m.label} tone={m.tone} dot />; } },
  ];

  const depCols: CraftTableProps<DepRow>["columns"] = [
    { key: "asset_name", label_id: "Aset CapEx", label_en: "Asset" },
    { key: "period_month", label_id: "Periode", label_en: "Period", render: (_v, r) => <span className="font-mono text-xs">{r.period_year}-{String(r.period_month).padStart(2, "0")}</span> },
    { key: "amount", label_id: "Penyusutan", label_en: "Amount", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
  ];

  const recCols: CraftTableProps<RecRow>["columns"] = [
    { key: "name", label_id: "Nama Beban Rutin", label_en: "Name" },
    { key: "category_name", label_id: "Kategori", label_en: "Category" },
    { key: "cadence", label_id: "Siklus", label_en: "Cadence", render: (v) => <StatusBadge label={glCadenceLabel(String(v))} tone="info" /> },
    { key: "amount", label_id: "Nominal", label_en: "Amount", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "next_run_date", label_id: "Jatuh Tempo", label_en: "Next", render: (v) => <span className="font-mono text-xs tabular-nums">{String(v)}</span> },
    { key: "is_active", label_id: "Status", label_en: "Status", render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot /> },
  ];

  const coaList = coaQ.data?.data ?? [];
  const yearOptions = Array.from({ length: 7 }, (_, i) => {
    const y = nowDate.getFullYear() - 4 + i;
    return { value: String(y), label: String(y) };
  });

  return (
    <FinancePageShell
      title="Akuntansi Double-Entry GL"
      subtitle="Neraca saldo, jurnal berimbang otomatis (dompet PRIBADI terisolasi mutlak), cutover LITE→FULL, tutup buku tahunan, & penyusutan aset."
      requiredTier="FULL"
    >
      {!perms.isLoading && !perms.canViewGl ? (
        <SurfaceCard className="p-6 text-center text-sm text-[var(--text-muted)]">
          Akun Anda tidak memiliki izin <code>finance.view_gl</code>. Hubungi Pemilik Usaha untuk mengatur akses di Pengaturan Staf.
        </SurfaceCard>
      ) : (
        <div className={isFullscreen ? "space-y-4 p-4" : "space-y-4"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CraftSlidingTabs<GlTabKey>
              tabs={[
                { id: "tb", label: "Neraca Saldo" },
                { id: "journals", label: "Jurnal GL" },
                { id: "coa", label: "CoA & Mapping (18)" },
                { id: "cutover", label: "Cutover & Periode" },
                { id: "closing", label: "Tutup Buku Tahunan" },
                { id: "assets", label: "Penyusutan & Rutin" },
              ]}
              activeId={tab}
              ariaLabel="Tab Akuntansi GL"
              onChange={handleSelectGlTab}
            />
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton variant="secondary" disabled={refreshing} onClick={() => void handleRefresh()}>
                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "Memuat..." : "Muat Ulang"}
              </ActionButton>
              <ActionButton variant="secondary" onClick={() => void toggleFullscreen()}>
                {isFullscreen ? <Minimize2 className="mr-1.5 h-3.5 w-3.5" /> : <Maximize2 className="mr-1.5 h-3.5 w-3.5" />}
                {isFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
              </ActionButton>
            </div>
          </div>

          <ContextualGuideBanner
            storageKey="fin-gl-hub-guide"
            title="Cara Kerja Akuntansi Double-Entry GL (Append-Only)"
            summary="Seluruh mutasi bisnis terhubung otomatis ke 18 aturan mapping saat Cutover aktif. Jurnal berstatus Terposting bersifat immutable dan dompet PRIBADI terisolasi mutlak."
            defaultOpen={false}
            compact
            items={[
              { term: "CoA & 18 Mapping", description: "Provision CoA Standar Bakery & 18 aturan mapping otomatis untuk POS, Pembelian, Opname, Transfer, Waste, Kasbon, Prive, Modal & Settlement." },
              { term: "Cutover LITE → FULL", description: "Membukukan saldo awal satu kali (hanya kanal gateway online masuk akun 1110 Clearing T+0; Tunai, QRIS Statis & Transfer Manual dikecualikan)." },
              { term: "Reversal & Tutup Buku", description: "Koreksi jurnal terposting wajib memakai jurnal pembalik dengan alasan minimal 5 karakter. Tutup Buku Tahunan memindahkan laba/rugi bersih ke akun 3300 (Laba Ditahan)." },
            ]}
          />

          <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

          {tab === "tb" ? (
            <GlTrialBalancePanel auth={auth} outletId={outletIdParam ?? null} enabled={perms.canViewGl} onSelectAccount={setDetailTb} />
          ) : null}

          {tab === "journals" ? (
            <GlJournalsPanel
              auth={auth}
              outletId={outletIdParam ?? null}
              enabled={perms.canViewGl}
              canManage={perms.canManageGl}
              postingId={postingId}
              onView={setDetailJe}
              onPostDraft={(je) => postDraftMut.mutate(je.id)}
              onDeleteDraft={setDelDraftJe}
              onOpenReverse={setReverseTarget}
            />
          ) : null}

          {tab === "coa" ? (
            <div className="space-y-4">
              {perms.canManageGl ? (
                <div className="flex flex-wrap justify-end gap-2">
                  <ActionButton variant="secondary" onClick={() => { setEditingCoa(null); setCoaModalOpen(true); }}>+ Tambah Akun Kustom</ActionButton>
                  <ActionButton disabled={provMut.isPending} onClick={() => provMut.mutate()}>Provision CoA Standar Bakery &amp; 18 Mapping</ActionButton>
                </div>
              ) : null}
              {coaQ.isError ? <ErrorState message={coaQ.error.message} onRetry={() => void coaQ.refetch()} /> : null}
              <CraftTable<CoaRow> tableId="fin-gl-coa" tier="enterprise" language="id" data={coaList as CoaRow[]} columns={coaCols} isLoading={coaQ.isLoading} emptyMessage="Belum ada Bagan Akun." enableRowDuplicate={false} enableAuditDrawer={false} onRefresh={() => void coaQ.refetch()} actions={perms.canManageGl ? (r) => <RowActions onEdit={() => { setEditingCoa(r); setCoaModalOpen(true); }} editLabel={`Edit akun ${r.code}`} /> : undefined} />
              {mapQ.isError ? <ErrorState message={mapQ.error.message} onRetry={() => void mapQ.refetch()} /> : null}
              <CraftTable<MapRow> tableId="fin-gl-maps" tier="enterprise" language="id" data={(mapQ.data?.data ?? []) as MapRow[]} columns={mapCols} isLoading={mapQ.isLoading} emptyMessage="Belum ada aturan mapping." enableRowDuplicate={false} enableAuditDrawer={false} onRefresh={() => void mapQ.refetch()} actions={perms.canManageGl ? (r) => <RowActions onEdit={() => setEditingMap(r)} editLabel={`Ubah mapping ${r.event_type}`} /> : undefined} />
            </div>
          ) : null}

          {tab === "cutover" ? (
            <GlCutoverPanel auth={auth} enabled={perms.canViewGl} canClosePeriod={perms.canClosePeriod} todayIso={tz.todayIso} onFeedback={setFeedback} />
          ) : null}

          {tab === "closing" ? (
            <GlYearEndClosingPanel auth={auth} enabled={perms.canViewGl} canClosePeriod={perms.canClosePeriod} defaultYear={nowDate.getFullYear()} onFeedback={setFeedback} />
          ) : null}

          {tab === "assets" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="flex flex-wrap items-end gap-2 text-xs">
                  <div className="w-28">
                    <CraftSelect id="gl-dep-year" label="Tahun" value={depYear} onChange={setDepYear} options={yearOptions} />
                  </div>
                  <div className="w-36">
                    <CraftSelect id="gl-dep-month" label="Bulan" value={depMonth} onChange={setDepMonth} options={[...MONTH_OPTIONS]} />
                  </div>
                  <Link href="/finance/capex?tab=depreciation" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                    Pratinjau di CapEx &amp; ROI →
                  </Link>
                </div>
                {perms.canManageGl ? (
                  <div className="flex flex-wrap gap-2">
                    <Link href="/finance/gl/recurring/create" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                      + Tambah Beban Rutin
                    </Link>
                    <ActionButton disabled={depMut.isPending} onClick={() => depMut.mutate()}>
                      Jalankan Penyusutan {depYear}-{depMonth.padStart(2, "0")}
                    </ActionButton>
                  </div>
                ) : null}
              </div>
              {depQ.isError ? <ErrorState message={depQ.error.message} onRetry={() => void depQ.refetch()} /> : null}
              <CraftTable<DepRow> tableId="fin-gl-dep" tier="enterprise" language="id" data={(depQ.data?.data ?? []) as DepRow[]} columns={depCols} isLoading={depQ.isLoading} emptyMessage="Belum ada riwayat penyusutan aset." enableRowDuplicate={false} enableAuditDrawer={false} onRowClick={(r) => setDetailDep(r)} onRefresh={() => void depQ.refetch()} actions={(r) => <RowActions onView={() => setDetailDep(r)} viewLabel="Lihat detail penyusutan" />} />
              {recQ.isError ? <ErrorState message={recQ.error.message} onRetry={() => void recQ.refetch()} /> : null}
              <CraftTable<RecRow> tableId="fin-gl-rec" tier="enterprise" language="id" data={(recQ.data?.data ?? []) as RecRow[]} columns={recCols} isLoading={recQ.isLoading} emptyMessage="Belum ada beban rutin terdaftar." enableRowDuplicate={false} enableAuditDrawer={false} onRefresh={() => void recQ.refetch()} actions={perms.canManageGl ? (r) => <RowActions onEdit={() => router.push(`/finance/gl/recurring/${r.id}/edit`)} editLabel={`Edit ${r.name}`} onDelete={() => setDelRec(r)} deleteLabel={`Hapus ${r.name}`} /> : undefined} />
            </div>
          ) : null}

          <JournalDetailDrawer
            entry={detailJe}
            onClose={() => setDetailJe(null)}
            onPostDraft={perms.canManageGl ? (je) => postDraftMut.mutate(je.id) : undefined}
            onDeleteDraft={perms.canManageGl ? setDelDraftJe : undefined}
            onReverse={perms.canManageGl ? (je) => setReverseTarget(je) : undefined}
            busy={postDraftMut.isPending || delDraftMut.isPending || revJe.isPending}
          />
          <AccountLedgerDrawer
            auth={auth}
            account={detailTb}
            onClose={() => setDetailTb(null)}
            onOpenJournal={(entryNo) => void openJournalByNo(entryNo)}
          />
          <DepreciationDetailDrawer run={detailDep} onClose={() => setDetailDep(null)} />
          <GlReverseJournalModal
            entry={reverseTarget}
            pending={revJe.isPending}
            defaultDate={tz.todayIso}
            onClose={() => setReverseTarget(null)}
            onConfirm={(id, reason, reversalDate) => revJe.mutate({ id, reason, reversalDate })}
          />
          <CoaFormModal auth={auth} open={coaModalOpen} editing={editingCoa} accounts={coaList} onClose={() => setCoaModalOpen(false)} onFeedback={setFeedback} />
          <MappingRuleModal auth={auth} mapping={editingMap} accounts={coaList} onClose={() => setEditingMap(null)} onFeedback={setFeedback} />
          <ConfirmDialog open={Boolean(delDraftJe)} title="Hapus Jurnal Draf?" description={delDraftJe ? `Draf jurnal "${delDraftJe.entry_no}" akan dihapus permanen.` : ""} confirmLabel="Ya, Hapus" danger loading={delDraftMut.isPending} onCancel={() => setDelDraftJe(null)} onConfirm={() => delDraftJe && delDraftMut.mutate(delDraftJe.id)} />
          <ConfirmDialog open={Boolean(delRec)} title="Hapus Beban Rutin?" description={delRec ? `Beban rutin "${delRec.name}" akan dinonaktifkan.` : ""} confirmLabel="Ya, Hapus" danger loading={rmRec.isPending} onCancel={() => setDelRec(null)} onConfirm={() => delRec && rmRec.mutate(delRec.id)} />
        </div>
      )}
    </FinancePageShell>
  );
}
