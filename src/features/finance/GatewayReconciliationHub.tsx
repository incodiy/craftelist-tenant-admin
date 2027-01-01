"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ActionButton,
  ContextualGuideBanner,
  CraftDateInput,
  CraftSelect,
  CraftSlidingTabs,
  ErrorState,
  FeedbackBanner,
  formatIdr,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useGlPermissions } from "@/hooks/useGlPermissions";
import { usePayablesArPermissions } from "@/hooks/usePayablesArPermissions";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import {
  getReconSummary,
  listReconSettlements,
  type GatewayReconSettlementDto,
} from "@/lib/gateway-recon-api";
import {
  providerLabel,
  PROVIDER_OPTIONS,
  settlementJournalStatusMeta,
} from "@/lib/gateway-recon-utils";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { FeedbackState } from "@/features/inventory/inventory-labels";
import { FinancePaginationBar } from "./FinancePaginationBar";
import { FinancePageShell } from "./FinanceSubNav";
import { ReceivablesPanel } from "./payables-ar/ReceivablesPanel";
import { GatewayReconCharts } from "./reconciliation/GatewayReconCharts";
import { SettlementDetailDrawer } from "./reconciliation/SettlementDetailDrawer";
import { UnsettledPaymentsPanel } from "./reconciliation/UnsettledPaymentsPanel";

type SetRow = GatewayReconSettlementDto & Record<string, unknown>;
type ReconTab = "settlements" | "clearing" | "ar";
const VALID_TABS = new Set<string>(["settlements", "clearing", "ar"]);

export function GatewayReconciliationHub() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const { outletIdParam } = useActiveOutlet();
  const { getModule } = useEntitlements();
  const { isFullscreen, toggleFullscreen } = useFullscreen({ nativeOnly: true, exitOnUnmount: false });

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const glPerms = useGlPermissions(auth);
  const arPerms = usePayablesArPermissions(auth);
  const { todayIso } = useTenantTimezone(auth);

  const finEnt = getModule("finance");
  const flagRecon = finEnt ? Boolean(finEnt.config?.allow_gateway_reconciliation) : true;
  const flagAr = finEnt ? Boolean(finEnt.config?.allow_b2b_ar) : true;

  const canSeeRecon = flagRecon && glPerms.canViewGl;
  const canSeeAr = flagAr && arPerms.canViewReceivables;
  const canAccessAny = canSeeRecon || canSeeAr;

  const rawTab = searchParams.get("tab") ?? "";
  const defaultTab: ReconTab = VALID_TABS.has(rawTab)
    ? (rawTab as ReconTab)
    : canSeeRecon ? "settlements" : "ar";
  const [tab, setTab] = useState<ReconTab>(defaultTab);

  useEffect(() => {
    const q = searchParams.get("tab") ?? "";
    if (VALID_TABS.has(q) && q !== tab) setTab(q as ReconTab);
  }, [searchParams, tab]);

  const handleSelectTab = (next: ReconTab) => {
    setTab(next);
    router.replace(next === "settlements" ? "/finance/reconciliation" : `/finance/reconciliation?tab=${next}`, { scroll: false });
  };

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [provider, setProvider] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [hasVariance, setHasVariance] = useState(false);
  const [includeReversed, setIncludeReversed] = useState(false);
  const [detailSet, setDetailSet] = useState<GatewayReconSettlementDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const sumQ = useQuery({
    queryKey: ["fin-recon", "summary", activeTenantId, dateFrom, dateTo],
    queryFn: () => getReconSummary(auth, { date_from: dateFrom || undefined, date_to: dateTo || undefined }),
    enabled: Boolean(accessToken && activeTenantId && canSeeRecon),
  });

  const setQ = useQuery({
    queryKey: ["fin-recon", "settlements", activeTenantId, page, perPage, search, provider, dateFrom, dateTo, hasVariance, includeReversed],
    queryFn: () =>
      listReconSettlements(auth, {
        page, per_page: perPage,
        search: search || undefined,
        provider: provider || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        has_variance: hasVariance || undefined,
        include_reversed: includeReversed || undefined,
      }),
    enabled: Boolean(accessToken && activeTenantId && canSeeRecon && tab === "settlements"),
  });

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setFeedback(null);
    try {
      await Promise.all([
        qc.refetchQueries({ queryKey: ["fin-recon"], type: "active" }, { throwOnError: true }),
        qc.refetchQueries({ queryKey: ["payables-ar"], type: "active" }, { throwOnError: true }),
      ]);
      const ts = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setFeedback({ kind: "success", text: `Data Rekonsiliasi Gateway diperbarui (${ts}).` });
    } catch (e) {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memuat ulang data rekonsiliasi." });
    } finally {
      setRefreshing(false);
    }
  }

  const sum = sumQ.data?.data;
  const setRows = (setQ.data?.data ?? []) as SetRow[];
  const setTotal = setQ.data?.meta?.total ?? setRows.length;

  const tabs = [
    ...(canSeeRecon ? [{ id: "settlements" as const, label: `Settlement Gateway (${sum?.total_batches ?? 0})` }] : []),
    ...(canSeeRecon ? [{ id: "clearing" as const, label: `Clearing Belum Cair (${sum?.unsettled_count ?? 0})` }] : []),
    ...(canSeeAr ? [{ id: "ar" as const, label: "Piutang B2B (AR)" }] : []),
  ];

  const setCols: CraftTableProps<SetRow>["columns"] = [
    { key: "payout_date", label_id: "Tgl Cair", label_en: "Date", sortable: true, render: (v) => <span className="font-mono text-xs tabular-nums">{String(v)}</span> },
    { key: "provider", label_id: "Provider", label_en: "Provider", render: (v) => <StatusBadge label={providerLabel(String(v))} tone="info" /> },
    {
      key: "bank_reference",
      label_id: "Referensi Bank",
      label_en: "Ref",
      render: (_v, r) => (
        <div className="space-y-0.5">
          <p className="font-mono text-xs font-semibold text-[var(--primary)]">{r.bank_reference}</p>
          <div className="flex flex-wrap gap-1">
            <StatusBadge label={settlementJournalStatusMeta(r.journal_status).label} tone={settlementJournalStatusMeta(r.journal_status).tone} />
            {r.is_reversal ? <StatusBadge label="Pembalik" tone="danger" /> : null}
            {r.reversed_by_id ? <StatusBadge label="Dibalik" tone="neutral" /> : null}
          </div>
        </div>
      ),
    },
    { key: "gross_amount", label_id: "Bruto (Net Refund)", label_en: "Gross", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "total_fee_amount", label_id: "Fee MDR + PPN", label_en: "Fee", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "variance_amount", label_id: "Selisih Bank", label_en: "Variance", align: "right", render: (v) => <StatusBadge label={formatIdr(String(v))} tone={String(v) === "0" || String(v) === "0.0000" ? "success" : "warning"} /> },
    { key: "net_received", label_id: "Diterima Bersih", label_en: "Net", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v))}</span> },
  ];

  return (
    <FinancePageShell
      title="Rekonsiliasi Gateway & Piutang B2B"
      subtitle="Clearing T+0 vs pencairan bank T+1/T+2 (anti double-settlement, reversal append-only, impor CSV) serta invoice B2B terpadu."
      requiredTier="FULL"
    >
      {!glPerms.isLoading && !arPerms.isLoading && !canAccessAny ? (
        <SurfaceCard className="p-6 text-sm text-[var(--text-muted)]">
          Anda belum memiliki akses ke Rekonsiliasi Gateway maupun Piutang B2B (periksa paket fitur{" "}
          <code>allow_gateway_reconciliation</code> / <code>allow_b2b_ar</code> dan izin di{" "}
          <Link href="/settings/staff" className="underline">Pengaturan Staf &amp; RBAC</Link>).
        </SurfaceCard>
      ) : (
        <div className={isFullscreen ? "space-y-4 p-4" : "space-y-4"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CraftSlidingTabs<ReconTab>
              tabs={tabs}
              activeId={tab}
              ariaLabel="Tab Rekonsiliasi dan Piutang B2B"
              onChange={handleSelectTab}
            />
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton variant="secondary" disabled={refreshing} onClick={() => void handleRefresh()}>
                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
                {refreshing ? "Memuat..." : "Muat Ulang"}
              </ActionButton>
              <ActionButton variant="secondary" onClick={() => void toggleFullscreen()}>
                {isFullscreen ? <Minimize2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />}
                {isFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
              </ActionButton>
              {tab !== "ar" && glPerms.canManageGl && flagRecon ? (
                <Link
                  href="/finance/reconciliation/settlements/create"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Catat Settlement
                </Link>
              ) : null}
              {tab === "ar" && arPerms.canManageReceivables && flagAr ? (
                <Link
                  href="/finance/payables-ar/receivables/create"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Invoice Piutang B2B
                </Link>
              ) : null}
            </div>
          </div>

          <ContextualGuideBanner
            storageKey="fin-recon-hub-guide"
            title="Cara Kerja Rekonsiliasi Gateway & Piutang B2B"
            summary="Seluruh batch settlement bersifat append-only dengan proteksi database anti double-settlement. Kesalahan pencatatan dikoreksi lewat Balik Batch dengan alasan wajib."
            defaultOpen={false}
            compact
            items={[
              { term: "Clearing T+0 vs Cair Bank", description: "Hanya kanal online (QRIS Dinamis, VA, E-Wallet) yang masuk akun 1110 Clearing; Tunai, QRIS Statis & Transfer Manual dikecualikan agar tidak dobel hitung." },
              { term: "Impor CSV & Auto-Match", description: "Unggah atau tempel CSV mutasi bank pada halaman Catat Settlement; sistem mencocokkan otomatis berdasarkan provider_ref atau order_no." },
              { term: "Piutang B2B Terpusat", description: "Tab AR memakai sumber kebenaran yang sama dengan halaman Utang & Piutang (/api/v1/finance/receivables)." },
            ]}
          />

          <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

          {canSeeRecon && tab !== "ar" ? (
            <>
              {sumQ.isError ? <ErrorState message={sumQ.error.message} onRetry={() => void sumQ.refetch()} /> : null}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard label="Clearing Belum Cair" value={formatIdr(sum?.unsettled_amount ?? "0")} subtitle={`${sum?.unsettled_count ?? 0} transaksi`} tone={(sum?.unsettled_count ?? 0) > 0 ? "info" : "neutral"} loading={sumQ.isLoading} />
                <StatCard label="Total Batch Aktif" value={sum?.total_batches ?? 0} subtitle={`${sum?.reversed_batches ?? 0} pembalik`} tone="neutral" loading={sumQ.isLoading} />
                <StatCard label="Diterima Bersih" value={formatIdr(sum?.total_net_received ?? "0")} subtitle={`Bruto ${formatIdr(sum?.total_gross ?? "0")}`} tone="success" loading={sumQ.isLoading} />
                <StatCard label="Total MDR + PPN" value={formatIdr(sum?.total_fees ?? "0")} subtitle={sum?.gl_cutover_status === "ACTIVE" ? "GL Cutover Aktif" : "Pra-Cutover"} tone="warning" loading={sumQ.isLoading} />
                <StatCard label="Selisih Rekonsiliasi" value={formatIdr(sum?.total_variance ?? "0")} subtitle={`${sum?.variance_batches ?? 0} batch berselisih`} tone={(sum?.variance_batches ?? 0) > 0 ? "danger" : "success"} loading={sumQ.isLoading} />
              </div>
              <GatewayReconCharts
                dailySeries={sum?.daily_series ?? []}
                clearingAging={sum?.clearing_aging ?? []}
                onSelectDate={(iso) => { setDateFrom(iso); setDateTo(iso); setPage(1); handleSelectTab("settlements"); }}
                onOpenClearingTab={() => handleSelectTab("clearing")}
              />
            </>
          ) : null}

          {tab === "settlements" && canSeeRecon ? (
            <div className="space-y-4">
              <SurfaceCard className="space-y-3 p-4">
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <input type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Cari referensi bank / no. jurnal..." className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs lg:col-span-2" />
                  <CraftSelect id="recon-provider" value={provider} onChange={(v) => { setProvider(v); setPage(1); }} options={[{ value: "", label: "Semua Provider" }, ...PROVIDER_OPTIONS]} />
                  <button type="button" onClick={() => { setSearchInput(""); setSearch(""); setProvider(""); setDateFrom(""); setDateTo(""); setHasVariance(false); setIncludeReversed(false); setPage(1); }} className="min-h-10 cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--text)]">
                    Reset Filter
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-nowrap items-center gap-2">
                    <div className="w-40 shrink-0"><CraftDateInput id="recon-from" ariaLabel="Tanggal Cair Dari" value={dateFrom} max={dateTo || undefined} onChange={(v) => { setDateFrom(v); setPage(1); }} /></div>
                    <span className="shrink-0 text-xs text-[var(--text-muted)]">s.d.</span>
                    <div className="w-40 shrink-0"><CraftDateInput id="recon-to" ariaLabel="Tanggal Cair Sampai" value={dateTo} min={dateFrom || undefined} onChange={(v) => { setDateTo(v); setPage(1); }} /></div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
                      <input type="checkbox" checked={hasVariance} onChange={(e) => { setHasVariance(e.target.checked); setPage(1); }} className="h-4 w-4 accent-[var(--primary)]" />
                      Hanya ada selisih
                    </label>
                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
                      <input type="checkbox" checked={includeReversed} onChange={(e) => { setIncludeReversed(e.target.checked); setPage(1); }} className="h-4 w-4 accent-[var(--primary)]" />
                      Tampilkan batch dibalik &amp; pembalik
                    </label>
                  </div>
                </div>
              </SurfaceCard>

              {setQ.isError ? <ErrorState message={setQ.error.message} onRetry={() => void setQ.refetch()} /> : null}
              <CraftTable<SetRow>
                tableId="fin-recon-settlements"
                tier="enterprise"
                language="id"
                data={setRows}
                columns={setCols}
                isLoading={setQ.isLoading}
                emptyMessage="Belum ada batch settlement gateway pada filter ini."
                enableExport
                exportFilename="craftelist-gateway-settlements"
                enableRowDuplicate={false}
                enableAuditDrawer={false}
                onRowClick={(row) => setDetailSet(row)}
                onRefresh={() => void setQ.refetch()}
                actions={(row) => (
                  <RowActions onView={() => setDetailSet(row)} viewLabel={`Lihat rincian ${row.bank_reference}`} />
                )}
              />
              <FinancePaginationBar
                idPrefix="recon-set"
                total={setTotal}
                unitLabel="batch"
                page={page}
                perPage={perPage}
                onPageChange={setPage}
                onPerPageChange={setPerPage}
              />
            </div>
          ) : null}

          {tab === "clearing" && canSeeRecon ? (
            <UnsettledPaymentsPanel
              auth={auth}
              outletId={outletIdParam}
              canManage={glPerms.canManageGl}
              onCreateFromSelected={(picked) => {
                const ids = picked.map((p) => p.id).join(",");
                router.push(`/finance/reconciliation/settlements/create?payment_ids=${encodeURIComponent(ids)}`);
              }}
            />
          ) : null}

          {tab === "ar" && canSeeAr ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 px-4 py-2.5 text-xs">
                <span className="text-[var(--text-muted)]">
                  Menampilkan data terpusat yang tersinkronisasi penuh dengan modul <strong>Utang &amp; Piutang</strong>.
                </span>
                <Link href="/finance/payables-ar" className="font-semibold text-[var(--primary)] hover:underline">
                  Buka Ringkasan AP/AR →
                </Link>
              </div>
              <ReceivablesPanel
                todayIso={todayIso}
                canManage={arPerms.canManageReceivables}
                canReverse={arPerms.canReverse}
                initialBucket=""
                onClearBucket={() => {}}
                onFeedback={setFeedback}
              />
            </div>
          ) : null}

          <SettlementDetailDrawer
            auth={auth}
            settlement={detailSet}
            canReverse={arPerms.canReverse}
            onClose={() => setDetailSet(null)}
            onSuccess={(msg) => setFeedback({ kind: "success", text: msg })}
          />
        </div>
      )}
    </FinancePageShell>
  );
}
