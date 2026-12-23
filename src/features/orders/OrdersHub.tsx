"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  CraftSelect,
  EmptyState,
  ErrorState,
  RotateCcw,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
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

interface OutletOption {
  id: string;
  name: string;
}

const PAGE_SIZE = 20;

export function OrdersHub() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);

  const [page, setPage] = useState(1);
  const [outletFilter, setOutletFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [pickupDateFilter, setPickupDateFilter] = useState("");
  const [kpiFilter, setKpiFilter] = useState<KpiFilter>("all");
  const [settleOrder, setSettleOrder] = useState<OrderRecord | null>(null);
  const [voidOrder, setVoidOrder] = useState<OrderRecord | null>(null);
  const [proofTarget, setProofTarget] = useState<{ assetId: string; orderNo: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const auth = { token, tenantId };
  const enabled = Boolean(token && tenantId);

  const ordersQuery = useQuery({
    queryKey: ["orders", tenantId, page, outletFilter, typeFilter, pickupDateFilter],
    queryFn: () =>
      listOrders(auth, {
        page,
        perPage: PAGE_SIZE,
        outletId: outletFilter || undefined,
        orderType: typeFilter || undefined,
        pickupDate: pickupDateFilter || undefined,
      }),
    enabled,
  });

  const outletsQuery = useQuery({
    queryKey: ["outlets", tenantId],
    queryFn: () => tenantRequest<OutletOption[]>("/outlets?per_page=50", { method: "GET" }, auth),
    enabled,
    staleTime: 5 * 60_000,
  });

  const pmQuery = useQuery({
    queryKey: ["payment-methods", tenantId],
    queryFn: () =>
      tenantRequest<PaymentMethodRef[]>("/masters/payment-methods?per_page=50", { method: "GET" }, auth),
    enabled,
    staleTime: 5 * 60_000,
  });

  const today = new Date().toISOString().slice(0, 10);
  const quotasQuery = useQuery({
    queryKey: ["po-quotas", tenantId, today, outletFilter],
    queryFn: () =>
      listPoQuotas(auth, {
        outletId: outletFilter || undefined,
        dateFrom: today,
        perPage: 3,
      }),
    enabled,
  });

  const orders = ordersQuery.data?.data ?? [];
  const totalCount = ordersQuery.data?.meta?.total ?? orders.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const outlets = outletsQuery.data?.data ?? [];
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
    const list =
      kpiFilter === "awaiting"
        ? orders.filter((o) => o.status === "AWAITING_VERIFICATION" || o.status === "PENDING_PAYMENT")
        : kpiFilter === "active"
          ? orders.filter((o) => ["CONFIRMED", "IN_PRODUCTION", "READY"].includes(o.status))
          : kpiFilter === "outstanding"
            ? orders.filter(
                (o) => !TERMINAL_ORDER_STATUSES.includes(o.status) && Number(o.balance_due ?? 0) > 0,
              )
            : orders;
    return list as OrderTableRow[];
  }, [orders, kpiFilter]);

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">
            Pesanan &amp; Pre-Order
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Verifikasi bukti transfer manual, kelola antrean produksi PO, dan pantau sisa piutang
            pelanggan.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {kpiFilter !== "all" || outletFilter || typeFilter || pickupDateFilter ? (
            <button
              type="button"
              onClick={() => {
                setKpiFilter("all");
                setOutletFilter("");
                setTypeFilter("");
                setPickupDateFilter("");
                setPage(1);
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Filter
            </button>
          ) : null}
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
        </div>
      </div>

      {upcomingQuotas.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[var(--text-muted)]">Kuota Harian PO:</span>
          {upcomingQuotas.map((q) => {
            const used = q.quota_reserved + q.quota_confirmed;
            return (
              <Link
                key={q.id}
                href="/orders/po-quotas"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 font-mono tabular-nums hover:border-[var(--primary)]/50"
              >
                <span className="font-semibold">{q.target_date}</span>
                <span className="text-[var(--primary)]">
                  [{used}/{q.quota_limit} terisi]
                </span>
              </Link>
            );
          })}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <CraftSelect
          id="orders-filter-outlet"
          label="Filter Outlet"
          value={outletFilter}
          onChange={(v) => {
            setOutletFilter(v);
            setPage(1);
          }}
          options={[
            { value: "", label: "Semua Outlet" },
            ...outlets.map((o) => ({ value: o.id, label: o.name })),
          ]}
        />
        <CraftSelect
          id="orders-filter-type"
          label="Filter Tipe"
          value={typeFilter}
          onChange={(v) => {
            setTypeFilter(v);
            setPage(1);
          }}
          options={[
            { value: "", label: "Semua Tipe" },
            { value: "WALK_IN", label: "Walk-In POS" },
            { value: "PRE_ORDER", label: "Pre-Order" },
          ]}
        />
        <div className="space-y-1.5">
          <label
            htmlFor="orders-filter-pickup"
            className="block text-xs font-semibold text-[var(--text)]"
          >
            Jadwal Ambil
          </label>
          <input
            id="orders-filter-pickup"
            type="date"
            value={pickupDateFilter}
            onChange={(e) => {
              setPickupDateFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
          />
        </div>
      </div>

      <OrderSummaryStrip
        orders={orders}
        loading={ordersQuery.isLoading}
        activeFilter={kpiFilter}
        onSelectFilter={setKpiFilter}
      />

      {displayError ? <ErrorState message={displayError} onRetry={() => void refreshAll()} /> : null}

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

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span className="font-mono tabular-nums">
          Total server: {totalCount} pesanan · Halaman {page} / {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            ← Sebelumnya
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            Berikutnya →
          </button>
        </div>
      </div>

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
    </div>
  );
}
