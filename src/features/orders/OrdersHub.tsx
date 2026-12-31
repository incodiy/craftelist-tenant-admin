"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton, DetailDrawer, EmptyState, ErrorState, FeedbackBanner, HelpCircle, SurfaceCard,
} from "@craftelist/ui/primitives";
import { SalesSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  addOrderPayment, getOrderDetail, getOrdersSummary, listOrders, listPoQuotas,
  listShifts, makeIdemKey, transitionOrderStatus, verifyOrderPayment, voidOrRefundOrder,
  type OrderPayment, type OrderRecord,
} from "@/lib/f5-api";
import { getPosTenantProfile, listPosPaymentMethods } from "@/lib/pos-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getTodayIsoInTimezone } from "@/features/pos/pos-utils";
import { OrderPaymentModal, OrderVerifyModal, OrderVoidModal } from "./OrderActionsModals";
import {
  buildOrderColumns,
  buildOrderFilterChipsFromSummary,
  getOrderRoleFlags,
  ORDER_STATUS_META,
  OrderRowActions,
  type OrderTableRow,
} from "./orderColumns";
import { OrdersFilterBar, type OrdersViewMode } from "./OrdersFilterBar";
import { OrdersPoBoard } from "./OrdersPoBoard";
import { OrderSummaryStrip } from "./OrderSummaryStrip";
import { PaymentProofModal } from "./PaymentProofModal";

const PAGE_SIZE = 50;

export function OrdersHub() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { activeOutletId, outletIdParam, setActiveOutlet } = useActiveOutlet();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [orderType, setOrderType] = useState("");
  const [fulfillmentType, setFulfillmentType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [outstandingOnly, setOutstandingOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<OrdersViewMode>("table");
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState("—");

  const [settleOrder, setSettleOrder] = useState<OrderRecord | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<{ order: OrderRecord; payment: OrderPayment } | null>(null);
  const [voidOrder, setVoidOrder] = useState<OrderRecord | null>(null);
  const [proofTarget, setProofTarget] = useState<{ assetId: string; orderNo: string } | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const st = sp.get("status")?.trim().toUpperCase();
    if (st) setStatusFilter(st);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setIsFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  const auth = { token, tenantId };
  const enabled = Boolean(token && tenantId);
  const { canAdvanceKitchen } = getOrderRoleFlags(activeRole);

  const profileQuery = useQuery({
    queryKey: ["tenant-profile", tenantId],
    queryFn: () => getPosTenantProfile(auth),
    enabled,
    staleTime: 5 * 60_000,
  });
  const tenantTz = profileQuery.data?.data?.timezone || "Asia/Jakarta";
  const todayIso = useMemo(() => getTodayIsoInTimezone(tenantTz), [tenantTz]);

  const effectiveOrderType = viewMode === "board" ? "PRE_ORDER" : orderType || undefined;

  const ordersQuery = useQuery({
    queryKey: [
      "orders", tenantId, activeOutletId ?? "all", debouncedSearch, effectiveOrderType ?? "all",
      fulfillmentType, statusFilter, dateFrom, dateTo, outstandingOnly, page, viewMode,
    ],
    queryFn: () =>
      listOrders(auth, {
        q: debouncedSearch || undefined,
        outletId: outletIdParam,
        orderType: effectiveOrderType,
        fulfillmentType: fulfillmentType || undefined,
        status: statusFilter || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        hasBalanceDue: outstandingOnly || undefined,
        page: viewMode === "board" ? 1 : page,
        perPage: viewMode === "board" ? 100 : PAGE_SIZE,
      }),
    enabled,
    refetchInterval: autoRefresh ? 30_000 : false,
  });

  const summaryQuery = useQuery({
    queryKey: ["orders-summary", tenantId, activeOutletId ?? "all", debouncedSearch, effectiveOrderType ?? "all", fulfillmentType, dateFrom, dateTo],
    queryFn: () =>
      getOrdersSummary(auth, {
        q: debouncedSearch || undefined,
        outletId: outletIdParam,
        orderType: effectiveOrderType,
        fulfillmentType: fulfillmentType || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
    enabled,
    refetchInterval: autoRefresh ? 30_000 : false,
  });

  const pmQuery = useQuery({
    queryKey: ["pos-payment-methods", tenantId],
    queryFn: () => listPosPaymentMethods(auth),
    enabled,
    staleTime: 5 * 60_000,
  });

  const shiftsQuery = useQuery({
    queryKey: ["open-shifts", tenantId],
    queryFn: () => listShifts(auth, { status: "OPEN" }),
    enabled,
    staleTime: 60_000,
  });

  const quotasQuery = useQuery({
    queryKey: ["po-quotas", tenantId, todayIso, activeOutletId ?? "all"],
    queryFn: () => listPoQuotas(auth, { outletId: outletIdParam, dateFrom: todayIso, perPage: 7 }),
    enabled,
  });

  useEffect(() => {
    if (ordersQuery.dataUpdatedAt > 0) {
      setLastSyncedLabel(
        new Intl.DateTimeFormat("id-ID", { timeStyle: "medium", timeZone: tenantTz }).format(
          new Date(ordersQuery.dataUpdatedAt),
        ),
      );
    }
  }, [ordersQuery.dataUpdatedAt, tenantTz]);

  const rawOrders = ordersQuery.data?.data ?? [];
  const rows = rawOrders as OrderTableRow[];

  const totalCount = ordersQuery.data?.meta?.total ?? rawOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const paymentMethods = pmQuery.data?.data ?? [];
  const openShifts = shiftsQuery.data?.data ?? [];
  const upcomingQuotas = quotasQuery.data?.data ?? [];

  const refErrors = [
    pmQuery.isError ? "metode pembayaran" : null,
    quotasQuery.isError ? "kuota PO" : null,
    shiftsQuery.isError ? "shift aktif" : null,
  ].filter(Boolean);

  const refreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["orders", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["orders-summary", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["open-shifts", tenantId] }),
    ]);
  };

  async function runAction(successMsg: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      await refreshAll();
      setFeedback({ kind: "success", text: successMsg });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memproses aksi pesanan." });
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenVerify(order: OrderRecord) {
    setBusy(true);
    setFeedback(null);
    try {
      const detail = await getOrderDetail(auth, order.id);
      const pending = (detail.data.payments ?? []).find((p) => p.verification_status === "PENDING_MANUAL");
      if (!pending) throw new Error("Tidak ada pembayaran yang menunggu verifikasi manual pada pesanan ini.");
      setVerifyTarget({ order: detail.data, payment: pending });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memuat detail pembayaran." });
    } finally {
      setBusy(false);
    }
  }

  async function handleViewProof(order: OrderRecord) {
    try {
      const detail = await getOrderDetail(auth, order.id);
      const withProof = (detail.data.payments ?? []).find((p) => p.proof_asset_id);
      if (!withProof?.proof_asset_id) throw new Error("Belum ada lampiran bukti transfer pada pesanan ini.");
      setProofTarget({ assetId: withProof.proof_asset_id, orderNo: order.order_no });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memuat bukti transfer." });
    }
  }

  const handleResetAll = () => {
    setSearch(""); setDebouncedSearch(""); setOrderType(""); setFulfillmentType("");
    setStatusFilter(""); setDateFrom(""); setDateTo(""); setOutstandingOnly(false);
    setActiveOutlet(null); setPage(1);
    if (typeof window !== "undefined") window.history.replaceState(null, "", window.location.pathname);
  };

  const hasActiveFilters = Boolean(
    search || orderType || fulfillmentType || statusFilter || dateFrom || dateTo ||
    outstandingOnly || activeOutletId,
  );
  const columns = useMemo(() => buildOrderColumns(tenantTz, !activeOutletId), [tenantTz, activeOutletId]);
  const statusFilterChips = useMemo(
    () => buildOrderFilterChipsFromSummary(summaryQuery.data?.data),
    [summaryQuery.data?.data],
  );
  const activeChipId = !statusFilter ? "__all__" : statusFilter.includes(",") ? "" : statusFilter;

  if (!enabled) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola pesanan dan Pre-Order." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const voidOriginStatus = voidOrder?.cashier_shift_id
    ? openShifts.some((s) => s.id === voidOrder.cashier_shift_id) ? "OPEN" : "CLOSED"
    : "UNKNOWN";

  return (
    <section className={isFullscreen ? "fixed inset-0 z-40 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6 space-y-4" : "space-y-4"}>
      <PageHeader
        title="Pesanan & Pre-Order"
        subtitle="Verifikasi bukti transfer, kelola papan produksi PO, dan pantau sisa piutang lintas outlet."
        actions={
          <>
            <button type="button" onClick={() => setGuideOpen(true)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]">
              <HelpCircle className="h-4 w-4" aria-hidden="true" /> Panduan
            </button>
            <Link href="/orders/po-quotas" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]">
              Atur Kuota PO
            </Link>
            <Link href="/pos" className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]">
              + Pesanan Baru
            </Link>
          </>
        }
      />

      {!isFullscreen ? <SalesSubNav /> : null}

      <OrderSummaryStrip
        summary={summaryQuery.data?.data}
        loading={summaryQuery.isLoading}
        statusFilter={statusFilter}
        outstandingOnly={outstandingOnly}
        onSelectStatus={(nextCsv) => { setStatusFilter(nextCsv); setPage(1); }}
        onToggleOutstanding={() => { setOutstandingOnly((prev) => !prev); setPage(1); }}
        onResetQuick={() => { setStatusFilter(""); setOutstandingOnly(false); setPage(1); }}
        pulseTrailing={upcomingQuotas.length > 0 ? (
          <>
            <span className="font-semibold text-[var(--text-muted)]">Kuota PO:</span>
            {upcomingQuotas.slice(0, 4).map((q) => (
              <Link key={q.id} href="/orders/po-quotas" className={`inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 font-mono text-[10px] tabular-nums ${q.is_closed ? "bg-[var(--danger-bg)] text-[var(--danger-fg)]" : "bg-[var(--surface-elevated)]/60 text-[var(--text)]"}`}>
                <span>{q.target_date.slice(5)}</span>
                <span className={q.is_closed ? "font-bold" : "text-[var(--primary)]"}>
                  {q.is_closed ? "LIBUR" : `${q.quota_reserved + q.quota_confirmed}/${q.quota_limit}`}
                </span>
              </Link>
            ))}
          </>
        ) : undefined}
      />

      <OrdersFilterBar
        search={search} onSearchChange={setSearch}
        orderType={orderType} onOrderTypeChange={(v) => { setOrderType(v); setPage(1); }}
        fulfillmentType={fulfillmentType} onFulfillmentTypeChange={(v) => { setFulfillmentType(v); setPage(1); }}
        statusFilter={statusFilter} onStatusFilterChange={(v) => { setStatusFilter(v); setPage(1); }}
        dateFrom={dateFrom} onDateFromChange={(v) => { setDateFrom(v); setPage(1); }}
        dateTo={dateTo} onDateToChange={(v) => { setDateTo(v); setPage(1); }}
        outstandingOnly={outstandingOnly} onOutstandingOnlyChange={(v) => { setOutstandingOnly(v); setPage(1); }}
        viewMode={viewMode} onViewModeChange={setViewMode}
        autoRefresh={autoRefresh} onAutoRefreshChange={setAutoRefresh}
        isFullscreen={isFullscreen} onToggleFullscreen={() => setIsFullscreen((p) => !p)}
        lastSyncedLabel={lastSyncedLabel} hasActiveFilters={hasActiveFilters} onResetAll={handleResetAll}
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {ordersQuery.isError ? (
        <ErrorState message={ordersQuery.error instanceof Error ? ordersQuery.error.message : "Gagal memuat daftar pesanan."} onRetry={() => void refreshAll()} />
      ) : null}
      {summaryQuery.isError ? (
        <ErrorState message="Gagal memuat ringkasan KPI pesanan." onRetry={() => void summaryQuery.refetch()} />
      ) : null}
      {refErrors.length > 0 ? (
        <ErrorState message={`Gagal memuat referensi ${refErrors.join(", ")}.`} onRetry={() => void refreshAll()} />
      ) : null}

      {viewMode === "board" ? (
        <OrdersPoBoard
          orders={rawOrders} quotas={upcomingQuotas} todayIso={todayIso} busy={busy}
          statusFilter={statusFilter}
          canAdvanceKitchen={canAdvanceKitchen}
          onAdvance={(id, target) => void runAction(`Status pesanan diperbarui ke ${ORDER_STATUS_META[target]?.label ?? target}.`, () => transitionOrderStatus(auth, id, target))}
          onReviewVerify={(o) => void handleOpenVerify(o)}
        />
      ) : (
        <div className="space-y-3">
          <CraftTable<OrderTableRow>
            tableId="tenant-orders-hub" tier="enterprise" language="id"
            data={rows} isLoading={ordersQuery.isLoading}
            filterChips={statusFilterChips}
            activeFilterChipId={activeChipId}
            onFilterChipChange={(chipId) => {
              setStatusFilter(!chipId || chipId === "__all__" ? "" : chipId);
              setPage(1);
            }}
            searchPlaceholder="Filter cepat halaman ini..."
            emptyMessage="Belum ada pesanan yang cocok dengan filter ini."
            enableExport exportFilename="craftelist-orders"
            enableColumnToggle enableViewModeSwitch
            onRefresh={() => void refreshAll()}
            defaultSort={{ key: "created_at", direction: "desc" }}
            columns={columns}
            actions={(row) => (
              <OrderRowActions
                row={row} busy={busy} activeRole={activeRole}
                onNavigate={(id) => router.push(`/orders/${id}`)}
                onViewProof={(r) => void handleViewProof(r)}
                onReviewVerify={(r) => void handleOpenVerify(r)}
                onAdvance={(id, target) => void runAction("Status pesanan diperbarui.", () => transitionOrderStatus(auth, id, target))}
                onSettle={(r) => setSettleOrder(r)}
                onVoid={(r) => setVoidOrder(r)}
              />
            )}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span className="tabular-nums">Total <strong className="text-[var(--text)]">{totalCount}</strong> pesanan · Halaman <strong className="text-[var(--text)]">{page}</strong> / {totalPages}</span>
            <div className="flex gap-2">
              <ActionButton type="button" variant="secondary" disabled={page <= 1 || ordersQuery.isLoading} onClick={() => setPage((p) => p - 1)}>Sebelumnya</ActionButton>
              <ActionButton type="button" variant="secondary" disabled={page >= totalPages || ordersQuery.isLoading} onClick={() => setPage((p) => p + 1)}>Berikutnya</ActionButton>
            </div>
          </div>
        </div>
      )}

      <DetailDrawer open={guideOpen} onClose={() => setGuideOpen(false)} variant="modal" maxWidthClass="max-w-lg" title="Panduan Pesanan & Pre-Order" subtitle="Alur kerja aman dari verifikasi bukti hingga penyelesaian.">
        <div className="space-y-2.5 text-xs text-[var(--text-muted)]">
          <p><strong className="text-[var(--text)]">Review Bukti Transfer:</strong> Setiap persetujuan selalu melewati modal konfirmasi nominal, lampiran bukti, dan cek ulang TTL kuota PO.</p>
          <p><strong className="text-[var(--text)]">Papan PO:</strong> Kelompokkan Pre-Order aktif per tanggal ambil untuk mempercepat penjadwalan oven dapur.</p>
          <p><strong className="text-[var(--text)]">Void vs Refund:</strong> Jika shift asal sudah CLOSED dan stok terpotong, gunakan Refund (bukan Void) agar lot FEFO tetap akurat.</p>
        </div>
      </DetailDrawer>

      {settleOrder ? (
        <OrderPaymentModal order={settleOrder} paymentMethods={paymentMethods} openShifts={openShifts} busy={busy} onCancel={() => setSettleOrder(null)}
          onConfirm={(payload) => void runAction("Pembayaran pesanan berhasil dicatat.", async () => {
            await addOrderPayment(auth, settleOrder.id, payload, makeIdemKey("ord-pay"));
            setSettleOrder(null);
          })} />
      ) : null}
      {verifyTarget ? (
        <OrderVerifyModal order={verifyTarget.order} payment={verifyTarget.payment} busy={busy} onCancel={() => setVerifyTarget(null)}
          onOpenProof={(aid) => setProofTarget({ assetId: aid, orderNo: verifyTarget.order.order_no })}
          onDecision={(decision, notes) => void runAction(decision === "APPROVE" ? "Pembayaran disetujui." : "Bukti pembayaran ditolak.", async () => {
            await verifyOrderPayment(auth, verifyTarget.order.id, verifyTarget.payment.id, decision, notes);
            setVerifyTarget(null);
          })} />
      ) : null}
      {voidOrder ? (
        <OrderVoidModal order={voidOrder} paymentMethods={paymentMethods} originShiftStatus={voidOriginStatus} busy={busy} onCancel={() => setVoidOrder(null)}
          onConfirm={(p) => void runAction("Aksi void/refund berhasil diproses.", async () => {
            await voidOrRefundOrder(auth, voidOrder.id, p, makeIdemKey("ord-void"));
            setVoidOrder(null);
          })} />
      ) : null}
      {proofTarget ? <PaymentProofModal assetId={proofTarget.assetId} orderNo={proofTarget.orderNo} onClose={() => setProofTarget(null)} /> : null}
    </section>
  );
}
