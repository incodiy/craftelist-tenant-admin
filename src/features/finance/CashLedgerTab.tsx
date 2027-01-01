"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ActionButton,
  CraftSelect,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  RotateCcw,
  RowActions,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable } from "@craftelist/ui/table";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useFinancePermissions } from "@/hooks/useFinancePermissions";
import { useFullscreen } from "@/hooks/useFullscreen";
import { tenantRequest } from "@/lib/api-client";
import {
  buildCashDatePresetRange,
  canReverseCashEntry,
  type CashDatePreset,
} from "@/lib/cash-ledger-utils";
import { getLocalTodayIso } from "@/lib/date-utils";
import {
  getCashLedgerSummary,
  listCashLedger,
  type CashEntryKind,
  type CashLedgerEntryDto,
} from "@/lib/f7-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { CashLedgerCharts } from "./CashLedgerCharts";
import { CashLedgerDetailDrawer } from "./CashLedgerDetailDrawer";
import {
  CashLedgerFilterBar,
  type ExpenseCategoryOption,
} from "./CashLedgerFilterBar";
import {
  CASH_LEDGER_COLUMNS,
  CashLedgerKpiRow,
  type CashTableRow,
} from "./CashLedgerKpiRow";

export function CashLedgerTab() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = useMemo(
    () => (accessToken && activeTenantId ? { token: accessToken, tenantId: activeTenantId } : null),
    [accessToken, activeTenantId],
  );
  const perms = useFinancePermissions(auth ?? { token: "", tenantId: "" });
  const isOwner = perms.isOwner || activeRole === "OWNER";

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [allocFilter, setAllocFilter] = useState<"" | "BISNIS" | "PRIBADI">("");
  const [dirFilter, setDirFilter] = useState<"" | "IN" | "OUT">("");
  const [kindFilter, setKindFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [includeReversed, setIncludeReversed] = useState(true);
  const [datePreset, setDatePreset] = useState<CashDatePreset>("30d");
  const initialRange = useMemo(() => buildCashDatePresetRange("30d", getLocalTodayIso()), []);
  const [dateFrom, setDateFrom] = useState(initialRange.dateFrom);
  const [dateTo, setDateTo] = useState(initialRange.dateTo);
  const [detailEntry, setDetailEntry] = useState<CashLedgerEntryDto | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (activeRole && activeRole !== "OWNER" && allocFilter !== "BISNIS") {
      setAllocFilter("BISNIS");
    }
  }, [activeRole, allocFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const effectiveAlloc: "BISNIS" | "PRIBADI" | undefined = isOwner
    ? allocFilter || undefined
    : "BISNIS";

  const filterParams = {
    allocation: effectiveAlloc,
    direction: dirFilter || undefined,
    entry_kind: (kindFilter || undefined) as CashEntryKind | undefined,
    expense_category_id: categoryFilter || undefined,
    outlet_id: outletIdParam,
    search: searchQuery || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  };

  const categoriesQ = useQuery({
    queryKey: ["finance", "expense-categories", activeTenantId],
    queryFn: () =>
      tenantRequest<ExpenseCategoryOption[]>("/masters/expense-categories?page=1&per_page=100", { method: "GET" }, auth!),
    enabled: Boolean(auth),
  });

  const ledgerQ = useQuery({
    queryKey: ["finance", "cash-ledger", activeTenantId, activeOutletId ?? "all", page, perPage, includeReversed, filterParams],
    queryFn: () => listCashLedger({ ...filterParams, page, per_page: perPage, include_reversed: includeReversed }, auth!),
    enabled: Boolean(auth),
  });

  const summaryQ = useQuery({
    queryKey: ["finance", "cash-ledger-summary", activeTenantId, activeOutletId ?? "all", filterParams],
    queryFn: () => getCashLedgerSummary(filterParams, auth!),
    enabled: Boolean(auth),
  });

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setFeedback(null);
    try {
      await Promise.all([
        qc.refetchQueries({ queryKey: ["finance", "cash-ledger"], type: "active" }),
        qc.refetchQueries({ queryKey: ["finance", "cash-ledger-summary"], type: "active" }),
        qc.refetchQueries({ queryKey: ["finance", "expense-categories"], type: "active" }),
        qc.refetchQueries({ queryKey: ["rbac-me"], type: "active" }),
      ]);
      const ts = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setFeedback({ kind: "success", text: `Buku kas & grafik diperbarui (${ts}).` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memuat ulang buku kas." });
    } finally {
      setRefreshing(false);
    }
  }

  function applyPreset(preset: CashDatePreset) {
    setDatePreset(preset);
    setPage(1);
    const r = buildCashDatePresetRange(preset, getLocalTodayIso());
    setDateFrom(r.dateFrom);
    setDateTo(r.dateTo);
  }

  function resetAllFilters() {
    setPage(1);
    setAllocFilter(isOwner ? "" : "BISNIS");
    setDirFilter("");
    setKindFilter("");
    setCategoryFilter("");
    setSearchInput("");
    setSearchQuery("");
    setIncludeReversed(true);
    applyPreset("30d");
  }

  const rows = (ledgerQ.data?.data ?? []) as CashTableRow[];
  const total = ledgerQ.data?.meta?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const summary = summaryQ.data?.data;

  return (
    <div className={isFullscreen ? "min-h-screen space-y-4 bg-[var(--canvas)] p-4 sm:p-5" : "space-y-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          {isFullscreen ? (
            <h1 className="text-xl font-bold text-[var(--text)]">Buku Kas (Layar Penuh)</h1>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Ledger kas append-only dengan validasi SP-07, bukti struk privat, &amp; entri pembalik otomatis.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton variant="secondary" onClick={toggleFullscreen} className="min-h-10 text-xs">
            {isFullscreen ? (
              <><Minimize2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Keluar (Esc)</>
            ) : (
              <><Maximize2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Layar Penuh</>
            )}
          </ActionButton>
          <ActionButton variant="secondary" disabled={refreshing} onClick={() => void handleRefresh()} className="min-h-10 text-xs">
            <RefreshCw className={`mr-1.5 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            {refreshing ? "Memuat..." : "Muat Ulang"}
          </ActionButton>
          {perms.canManageLedger ? (
            <Link
              href="/finance/ledger/create"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] shadow-sm transition hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Catat Kas
            </Link>
          ) : null}
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {summaryQ.isLoading ? (
        <SkeletonBlock className="h-24 w-full rounded-2xl" />
      ) : summaryQ.isError ? (
        <ErrorState
          message={summaryQ.error instanceof Error ? summaryQ.error.message : "Gagal memuat ringkasan buku kas."}
          onRetry={() => void summaryQ.refetch()}
        />
      ) : summary ? (
        <>
          <CashLedgerKpiRow summary={summary} />
          <CashLedgerCharts
            summary={summary}
            activeKind={kindFilter}
            activeCategoryId={categoryFilter}
            onSelectDate={(d) => { setPage(1); setDatePreset("all"); setDateFrom(d); setDateTo(d); }}
            onSelectKind={(ek) => { setPage(1); setKindFilter(ek); }}
            onSelectCategory={(cid) => { setPage(1); setCategoryFilter(cid); }}
          />
        </>
      ) : null}

      <CashLedgerFilterBar
        isOwner={isOwner}
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        allocFilter={allocFilter}
        onAllocChange={(v) => { setPage(1); setAllocFilter(v); }}
        dirFilter={dirFilter}
        onDirChange={(v) => { setPage(1); setDirFilter(v); }}
        kindFilter={kindFilter}
        onKindChange={(v) => { setPage(1); setKindFilter(v); }}
        categoryFilter={categoryFilter}
        onCategoryChange={(v) => { setPage(1); setCategoryFilter(v); }}
        categories={categoriesQ.data?.data ?? []}
        categoriesError={categoriesQ.isError ? (categoriesQ.error instanceof Error ? categoriesQ.error.message : "Error") : null}
        onRetryCategories={() => void categoriesQ.refetch()}
        datePreset={datePreset}
        onPresetChange={applyPreset}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={(v) => { setPage(1); setDatePreset("all"); setDateFrom(v); }}
        onDateToChange={(v) => { setPage(1); setDatePreset("all"); setDateTo(v); }}
        includeReversed={includeReversed}
        onIncludeReversedChange={(v) => { setPage(1); setIncludeReversed(v); }}
        onResetFilters={resetAllFilters}
      />

      {ledgerQ.isLoading ? (
        <SkeletonBlock className="h-48 w-full rounded-2xl" />
      ) : ledgerQ.isError ? (
        <ErrorState
          message={ledgerQ.error instanceof Error ? ledgerQ.error.message : "Gagal memuat buku kas."}
          onRetry={() => void ledgerQ.refetch()}
        />
      ) : rows.length === 0 ? (
        <SurfaceCard>
          <EmptyState
            title="Belum ada entri buku kas"
            description="Tidak ada transaksi kas yang cocok dengan filter saat ini. Ubah filter atau catat arus kas baru."
            actionLabel={perms.canManageLedger ? "+ Catat Kas Baru" : undefined}
            onAction={perms.canManageLedger ? () => router.push("/finance/ledger/create") : undefined}
          />
        </SurfaceCard>
      ) : (
        <SurfaceCard className="space-y-3 p-4">
          <CraftTable<CashTableRow>
            tableId="tenant-cash-ledger"
            tier="enterprise"
            language="id"
            data={rows}
            columns={CASH_LEDGER_COLUMNS}
            isLoading={ledgerQ.isLoading}
            hideToolbar
            enableFilterChips={false}
            enableSavedViews={false}
            enableExport
            exportFilename="craftelist-cash-ledger"
            emptyMessage="Belum ada entri buku kas pada filter ini."
            enableRowDuplicate={false}
            enableAuditDrawer={false}
            onRowClick={(row) => setDetailEntry(row)}
            actions={(row) => (
              <RowActions
                onView={() => setDetailEntry(row)}
                viewLabel="Lihat detail entri kas"
                overflowItems={
                  canReverseCashEntry(row, perms.canReverseLedger, isOwner)
                    ? [
                        {
                          id: "reverse",
                          label: "Balik Entri (Append-Only)",
                          icon: <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />,
                          danger: true,
                          onSelect: () => setDetailEntry(row),
                        },
                      ]
                    : []
                }
              />
            )}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums">Total: {total} entri</span>
              <CraftSelect
                id="cash-per-page"
                value={String(perPage)}
                onChange={(v) => { setPage(1); setPerPage(Number(v) || 20); }}
                className="w-28"
                options={[
                  { value: "10", label: "10 / hal" },
                  { value: "20", label: "20 / hal" },
                  { value: "50", label: "50 / hal" },
                  { value: "100", label: "100 / hal" },
                ]}
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-8 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition hover:border-[var(--primary)]/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="font-mono tabular-nums">Halaman {page} dari {totalPages}</span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-8 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition hover:border-[var(--primary)]/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </SurfaceCard>
      )}

      <CashLedgerDetailDrawer
        entry={detailEntry}
        onClose={() => setDetailEntry(null)}
        canReversePerm={perms.canReverseLedger}
        isOwner={isOwner}
        onReversed={(msg) => setFeedback({ kind: "success", text: msg })}
      />
    </div>
  );
}
