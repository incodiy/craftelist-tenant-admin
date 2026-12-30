"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  DetailDrawer,
  EmptyState,
  ErrorState,
  HelpCircle,
  RotateCcw,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SalesSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { tenantRequest } from "@/lib/api-client";
import { getLocalTodayIso } from "@/lib/date-utils";
import {
  addOrderPayment,
  getOrderDetail,
  listOrders,
  listPoQuotas,
  makeIdemKey,
  transitionOrderStatus,
  verifyOrderPayment,
  voidOrRefundOrder,
  type OrderRecord,
} from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  OrderVoidModal,
  SettleBalanceModal,
  type PaymentMethodRef,
} from "./OrderActionsModals";
import {
  buildOrderColumns,
  OrderRowActions,
  TERMINAL_ORDER_STATUSES,
  type OrderTableRow,
} from "./orderColumns";
import { OrderSummaryStrip, type KpiFilter } from "./OrderSummaryStrip";
import { PaymentProofModal } from "./PaymentProofModal";

const PAGE_SIZE = 100;

export function OrdersHub() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);

  const { activeOutletId, outletIdParam, setActiveOutlet } = useActiveOutlet();
  const [kpiFilter, setKpiFilter] = useState<KpiFilter>("all");
  const [urlStatusFilter, setUrlStatusFilter] = useState<string | null>(null);
  const [settleOrder, setSettleOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("status");
    const norm = raw?.trim().toUpperCase();
    if (norm) setUrlStatusFilter(norm);
  }, []);
  const [voidOrder, setVoidOrder] = useState<OrderRecord | null>(null);
  const [proofTarget, setProofTarget] = useState<{ assetId: string; orderNo: string } | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const auth = { token, tenantId };
  const enabled = Boolean(token && tenantId);

  const ordersQuery = useQuery({
    queryKey: ["orders", tenantId, activeOutletId ?? "all"],
    queryFn: () =>
      listOrders(auth, {
        page: 1,
        perPage: PAGE_SIZE,
        outletId: outletIdParam,
      }),
    enabled,
  });

  const pmQuery = useQuery({
    queryKey: ["payment-methods", tenantId],
    queryFn: () =>
      tenantRequest<PaymentMethodRef[]>("/masters/payment-methods?per_page=50", { method: "GET" }, auth),
    enabled,
    staleTime: 5 * 60_000,
  });

  const today = getLocalTodayIso();
  const quotasQuery = useQuery({
    queryKey: ["po-quotas", tenantId, today, activeOutletId ?? "all"],
    queryFn: () =>
      listPoQuotas(auth, {
        outletId: outletIdParam,
        dateFrom: today,
        perPage: 3,
      }),
    enabled,
  });

  const orders = ordersQuery.data?.data ?? [];
  const paymentMethods = pmQuery.data?.data ?? [];
  const upcomingQuotas = quotasQuery.data?.data ?? [];

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["orders", tenantId] });
    await queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] });
  };

  async function runAction(fn: () => Promise<unknown>) {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
      await refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal memproses aksi pesanan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleViewProof(order: OrderRecord) {
    await runAction(async () => {
      const detail = await getOrderDetail(auth, order.id);
      const withProof = (detail.data.payments ?? []).find((p) => p.proof_asset_id);
      if (!withProof?.proof_asset_id) {
        throw new Error("Belum ada lampiran bukti transfer pada pesanan ini.");
      }
      setProofTarget({ assetId: withProof.proof_asset_id, orderNo: order.order_no });
    });
  }

  async function handleVerify(orderId: string, decision: "APPROVE" | "REJECT") {
    await runAction(async () => {
      const detail = await getOrderDetail(auth, orderId);
      const pending = (detail.data.payments ?? []).find(
        (p) => p.verification_status === "PENDING_MANUAL",
      );
      if (!pending) throw new Error("Tidak ada pembayaran PENDING_MANUAL pada pesanan ini.");
      await verifyOrderPayment(auth, orderId, pending.id, decision);
    });
  }

  const columns = useMemo(() => buildOrderColumns(), []);

  const filteredRows = useMemo(() => {
    const base = urlStatusFilter ? orders.filter((o) => o.status === urlStatusFilter) : orders;
    const list =
      kpiFilter === "awaiting"
        ? base.filter((o) => o.status === "AWAITING_VERIFICATION" || o.status === "PENDING_PAYMENT")
        : kpiFilter === "active"
          ? base.filter((o) => ["CONFIRMED", "IN_PRODUCTION", "READY"].includes(o.status))
          : kpiFilter === "outstanding"
            ? base.filter(
                (o) => !TERMINAL_ORDER_STATUSES.includes(o.status) && Number(o.balance_due ?? 0) > 0,
              )
            : base;
    return list as OrderTableRow[];
  }, [orders, kpiFilter, urlStatusFilter]);

  if (!enabled) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk melihat daftar pesanan dan verifikasi pembayaran PO."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const displayError =
    actionError ??
    (ordersQuery.isError
      ? ordersQuery.error instanceof Error
        ? ordersQuery.error.message
        : "Gagal memuat daftar pesanan."
      : null);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Pesanan & Pre-Order"
        subtitle="Verifikasi bukti transfer manual, kelola antrean produksi PO, dan pantau sisa piutang pelanggan."
        actions={
          <>
            {kpiFilter !== "all" || activeOutletId ? (
              <button
                type="button"
                onClick={() => {
                  setKpiFilter("all");
                  setActiveOutlet(null);
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="Buka panduan pesanan"
              title="Panduan Pesanan & Verifikasi"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              Panduan
            </button>
            <Link
              href="/orders/po-quotas"
              className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] shadow-sm transition hover:bg-[var(--surface-elevated)]"
            >
              Atur Kuota PO
            </Link>
            <Link
              href="/pos"
              className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] shadow-sm transition hover:bg-[var(--primary-hover)]"
            >
              + Pesanan Baru
            </Link>
          </>
        }
      />

      <SalesSubNav />

      <OrderSummaryStrip
        orders={orders}
        loading={ordersQuery.isLoading}
        activeFilter={kpiFilter}
        onSelectFilter={setKpiFilter}
        pulseTrailing={
          upcomingQuotas.length > 0 ? (
            <>
              <span className="font-semibold text-[var(--text-muted)]">Kuota PO:</span>
              {upcomingQuotas.map((q) => {
                const used = q.quota_reserved + q.quota_confirmed;
                return (
                  <Link
                    key={q.id}
                    href="/orders/po-quotas"
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2 py-0.5 font-mono text-[10px] tabular-nums transition hover:border-[var(--primary)]/50"
                  >
                    <span className="font-semibold text-[var(--text)]">{q.target_date.slice(5)}</span>
                    <span className="text-[var(--primary)]">
                      {used}/{q.quota_limit}
                    </span>
                  </Link>
                );
              })}
            </>
          ) : undefined
        }
      />

      {displayError ? <ErrorState message={displayError} onRetry={() => void refreshAll()} /> : null}

      {urlStatusFilter ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--primary)]/35 bg-[var(--primary)]/10 px-3.5 py-2 text-xs">
          <span className="font-semibold text-[var(--primary)]">
            Menampilkan pesanan berstatus: <span className="font-mono">{urlStatusFilter}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setUrlStatusFilter(null);
              if (typeof window !== "undefined") {
                const url = new URL(window.location.href);
                url.searchParams.delete("status");
                window.history.replaceState(null, "", url.pathname + url.search);
              }
            }}
            className="font-bold text-[var(--danger-fg)] hover:underline"
          >
            Hapus Filter ×
          </button>
        </div>
      ) : null}

      <CraftTable<OrderTableRow>
        tableId="tenant-orders-hub"
        tier="enterprise"
        language="id"
        data={filteredRows}
        isLoading={ordersQuery.isLoading}
        searchPlaceholder="Cari nomor pesanan, tipe, atau status..."
        emptyMessage="Belum ada pesanan yang cocok dengan filter ini."
        enableExport
        exportFilename="craftelist-orders"
        enableColumnToggle
        enableViewModeSwitch
        enableFilterSwitch
        onRefresh={() => void refreshAll()}
        defaultSort={{ key: "created_at", direction: "desc" }}
        filterChips={[
          {
            id: "awaiting",
            label_id: "Menunggu Verifikasi",
            label_en: "Awaiting",
            filterFn: (r) => r.status === "AWAITING_VERIFICATION",
          },
          {
            id: "confirmed",
            label_id: "Dikonfirmasi",
            label_en: "Confirmed",
            filterFn: (r) => r.status === "CONFIRMED",
          },
          {
            id: "in_prod",
            label_id: "Produksi",
            label_en: "In Production",
            filterFn: (r) => r.status === "IN_PRODUCTION",
          },
          {
            id: "ready",
            label_id: "Siap Ambil",
            label_en: "Ready",
            filterFn: (r) => r.status === "READY",
          },
          {
            id: "completed",
            label_id: "Selesai",
            label_en: "Completed",
            filterFn: (r) => r.status === "COMPLETED",
          },
        ]}
        columns={columns}
        actions={(row) => (
          <OrderRowActions
            row={row}
            busy={busy}
            activeRole={activeRole}
            onNavigate={(id) => router.push(`/orders/${id}`)}
            onViewProof={(r) => void handleViewProof(r)}
            onVerify={(id, dec) => void handleVerify(id, dec)}
            onAdvance={(id, target) =>
              void runAction(() => transitionOrderStatus(auth, id, target))
            }
            onSettle={(r) => setSettleOrder(r)}
            onVoid={(r) => setVoidOrder(r)}
          />
        )}
      />

      <DetailDrawer
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        variant="modal"
        maxWidthClass="max-w-lg"
        title="Panduan Pesanan & Verifikasi"
        subtitle="Ringkasan alur pemrosesan pesanan Walk-In, Pre-Order, dan koreksi transaksi."
      >
        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
            <p className="font-bold text-[var(--text)]">Filter Cepat dari KPI &amp; Pulse Bar</p>
            <p className="mt-1 text-[var(--text-muted)]">
              Klik salah satu dari 4 kartu ringkasan atau pil status pada bar distribusi untuk memfilter tabel secara instan. Tekan Reset di header untuk kembali melihat semua data.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
            <p className="font-bold text-[var(--text)]">Menunggu Verifikasi</p>
            <p className="mt-1 text-[var(--text-muted)]">
              Periksa lampiran bukti transfer manual sebelum menyetujui pembayaran agar pesanan masuk ke antrean produksi dapur.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
            <p className="font-bold text-[var(--text)]">Void vs Refund</p>
            <p className="mt-1 text-[var(--text-muted)]">
              Transaksi selesai bersifat append-only. Koreksi dilakukan lewat alur Void/Refund agar buku besar kas dan stok FEFO tetap konsisten.
            </p>
          </div>
        </div>
      </DetailDrawer>

      {settleOrder ? (
        <SettleBalanceModal
          order={settleOrder}
          paymentMethods={paymentMethods}
          busy={busy}
          onCancel={() => setSettleOrder(null)}
          onConfirm={(pmId, amt, requiresManual) =>
            void runAction(async () => {
              await addOrderPayment(
                auth,
                settleOrder.id,
                { payment_method_id: pmId, payment_kind: "BALANCE_SETTLEMENT", amount: amt },
                makeIdemKey("po-settle"),
              );
              if (!requiresManual && Number(amt) >= Number(settleOrder.balance_due ?? 0)) {
                await transitionOrderStatus(auth, settleOrder.id, "COMPLETED");
              }
              setSettleOrder(null);
            })
          }
        />
      ) : null}

      {voidOrder ? (
        <OrderVoidModal
          order={voidOrder}
          busy={busy}
          onCancel={() => setVoidOrder(null)}
          onConfirm={(p) =>
            void runAction(async () => {
              await voidOrRefundOrder(auth, voidOrder.id, p, makeIdemKey("ord-void"));
              setVoidOrder(null);
            })
          }
        />
      ) : null}

      {proofTarget ? (
        <PaymentProofModal
          assetId={proofTarget.assetId}
          orderNo={proofTarget.orderNo}
          onClose={() => setProofTarget(null)}
        />
      ) : null}
    </section>
  );
}
