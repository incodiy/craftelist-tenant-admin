"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui";
import {
  Clock,
  EmptyState,
  ErrorState,
  Flame,
  ReceiptText,
  RotateCcw,
  StatCard,
  SurfaceCard,
  Wallet,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import {
  addOrderPayment,
  getOrderDetail,
  listOrders,
  makeIdemKey,
  transitionOrderStatus,
  verifyOrderPayment,
  voidOrRefundOrder,
  type OrderRecord,
} from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { OrderVoidModal, SettleBalanceModal } from "./OrderActionsModals";
import {
  buildOrderColumns,
  formatRp,
  OrderRowActions,
  TERMINAL_ORDER_STATUSES,
  type OrderTableRow,
} from "./orderColumns";

interface PaymentMethodOption {
  id: string;
  name: string;
}

type KpiFilter = "all" | "awaiting" | "active" | "outstanding";

export function OrdersHub() {
  const router = useRouter();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [settleOrder, setSettleOrder] = useState<OrderRecord | null>(null);
  const [voidOrder, setVoidOrder] = useState<OrderRecord | null>(null);
  const [kpiFilter, setKpiFilter] = useState<KpiFilter>("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token || !tenantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const auth = { token, tenantId };
      const [oRes, pmRes] = await Promise.all([
        listOrders(auth, {}),
        tenantRequest<PaymentMethodOption[]>("/masters/payment-methods?per_page=50", { method: "GET" }, auth),
      ]);
      setOrders(oRes.data ?? []);
      setPaymentMethods(pmRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar pesanan.");
    } finally {
      setLoading(false);
    }
  }, [token, tenantId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleVerify(orderId: string, decision: "APPROVE" | "REJECT") {
    if (!token || !tenantId) return;
    setBusy(true);
    setError(null);
    try {
      const auth = { token, tenantId };
      const detail = await getOrderDetail(auth, orderId);
      const pending = (detail.data.payments ?? []).find(
        (p) => p.verification_status === "PENDING_MANUAL",
      );
      if (!pending) throw new Error("Tidak ada pembayaran PENDING_MANUAL pada pesanan ini.");
      await verifyOrderPayment(auth, orderId, pending.id, decision);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memverifikasi pembayaran.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAdvance(orderId: string, target: "IN_PRODUCTION" | "READY" | "COMPLETED") {
    if (!token || !tenantId) return;
    setBusy(true);
    setError(null);
    try {
      await transitionOrderStatus({ token, tenantId }, orderId, target);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui status.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSettle(pmId: string, amount: string) {
    if (!token || !tenantId || !settleOrder) return;
    setBusy(true);
    setError(null);
    try {
      const auth = { token, tenantId };
      await addOrderPayment(
        auth,
        settleOrder.id,
        { payment_method_id: pmId, payment_kind: "BALANCE_SETTLEMENT", amount },
        makeIdemKey("po-settle"),
      );
      await transitionOrderStatus(auth, settleOrder.id, "COMPLETED");
      setSettleOrder(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal melunasi pesanan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVoid(payload: {
    action: "VOID" | "REFUND" | "DP_FORFEIT";
    void_reason_kind: "INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO";
    refund_amount?: string;
    reason: string;
  }) {
    if (!token || !tenantId || !voidOrder) return;
    setBusy(true);
    setError(null);
    try {
      await voidOrRefundOrder({ token, tenantId }, voidOrder.id, payload, makeIdemKey("ord-void"));
      setVoidOrder(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses void/refund.");
    } finally {
      setBusy(false);
    }
  }

  const columns = useMemo(() => buildOrderColumns(), []);

  const metrics = useMemo(() => {
    const awaiting = orders.filter(
      (o) => o.status === "AWAITING_VERIFICATION" || o.status === "PENDING_PAYMENT",
    ).length;
    const active = orders.filter(
      (o) => o.status === "CONFIRMED" || o.status === "IN_PRODUCTION" || o.status === "READY",
    ).length;
    const outstandingOrders = orders.filter(
      (o) => !TERMINAL_ORDER_STATUSES.includes(o.status) && Number(o.balance_due ?? 0) > 0,
    );
    const outstanding = outstandingOrders.reduce((acc, o) => acc + Number(o.balance_due ?? 0), 0);
    return {
      total: orders.length,
      awaiting,
      active,
      outstanding,
      outstandingCount: outstandingOrders.length,
    };
  }, [orders]);

  const filteredRows = useMemo(() => {
    const list =
      kpiFilter === "awaiting"
        ? orders.filter((o) => o.status === "AWAITING_VERIFICATION" || o.status === "PENDING_PAYMENT")
        : kpiFilter === "active"
          ? orders.filter((o) => ["CONFIRMED", "IN_PRODUCTION", "READY"].includes(o.status))
          : kpiFilter === "outstanding"
            ? orders.filter((o) => !TERMINAL_ORDER_STATUSES.includes(o.status) && Number(o.balance_due ?? 0) > 0)
            : orders;
    return list as OrderTableRow[];
  }, [orders, kpiFilter]);

  const toggleFilter = (next: KpiFilter) =>
    setKpiFilter((prev) => (prev === next ? "all" : next));

  if (!token || !tenantId) {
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">Pesanan &amp; Pre-Order</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Verifikasi bukti transfer manual, kelola antrean produksi PO, dan pantau sisa piutang pelanggan.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {kpiFilter !== "all" ? (
            <button
              type="button"
              onClick={() => setKpiFilter("all")}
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

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Pesanan"
          value={metrics.total}
          subtitle="Klik untuk tampilkan semua"
          icon={<ReceiptText className="h-4 w-4" />}
          tone="neutral"
          loading={loading}
          active={kpiFilter === "all"}
          onClick={() => setKpiFilter("all")}
        />
        <StatCard
          label="Menunggu Pembayaran / Bukti"
          value={metrics.awaiting}
          subtitle={metrics.awaiting > 0 ? "Perlu tindak lanjut kasir" : "Tidak ada antrean"}
          icon={<Clock className="h-4 w-4" />}
          tone="warning"
          loading={loading}
          active={kpiFilter === "awaiting"}
          onClick={() => toggleFilter("awaiting")}
        />
        <StatCard
          label="Sedang Diproses / Siap"
          value={metrics.active}
          subtitle="Confirmed, produksi & siap ambil"
          icon={<Flame className="h-4 w-4" />}
          tone="info"
          loading={loading}
          active={kpiFilter === "active"}
          onClick={() => toggleFilter("active")}
        />
        <StatCard
          label="Total Sisa Piutang PO"
          value={formatRp(String(metrics.outstanding))}
          subtitle={`${metrics.outstandingCount} pesanan belum lunas`}
          icon={<Wallet className="h-4 w-4" />}
          tone="primary"
          loading={loading}
          active={kpiFilter === "outstanding"}
          onClick={() => toggleFilter("outstanding")}
        />
      </div>

      {error ? <ErrorState message={error} onRetry={() => void loadData()} /> : null}

      <CraftTable<OrderTableRow>
        tableId="tenant-orders-hub"
        tier="enterprise"
        language="id"
        data={filteredRows}
        isLoading={loading}
        searchPlaceholder="Cari nomor pesanan, tipe, atau status..."
        emptyMessage="Belum ada pesanan yang cocok dengan filter ini."
        enableExport
        exportFilename="craftelist-orders"
        enableColumnToggle
        enableViewModeSwitch
        enableFilterSwitch
        onRefresh={() => void loadData()}
        defaultSort={{ key: "created_at", direction: "desc" }}
        filterChips={[
          { id: "awaiting", label_id: "Menunggu Verifikasi", label_en: "Awaiting", filterFn: (r) => r.status === "AWAITING_VERIFICATION" },
          { id: "confirmed", label_id: "Dikonfirmasi", label_en: "Confirmed", filterFn: (r) => r.status === "CONFIRMED" },
          { id: "in_prod", label_id: "Produksi", label_en: "In Production", filterFn: (r) => r.status === "IN_PRODUCTION" },
          { id: "ready", label_id: "Siap Ambil", label_en: "Ready", filterFn: (r) => r.status === "READY" },
          { id: "completed", label_id: "Selesai", label_en: "Completed", filterFn: (r) => r.status === "COMPLETED" },
        ]}
        columns={columns}
        actions={(row) => (
          <OrderRowActions
            row={row}
            busy={busy}
            onNavigate={(id) => router.push(`/orders/${id}`)}
            onVerify={(id, dec) => void handleVerify(id, dec)}
            onAdvance={(id, target) => void handleAdvance(id, target)}
            onSettle={(r) => setSettleOrder(r)}
            onVoid={(r) => setVoidOrder(r)}
          />
        )}
      />

      {settleOrder ? (
        <SettleBalanceModal
          order={settleOrder}
          paymentMethods={paymentMethods}
          busy={busy}
          onCancel={() => setSettleOrder(null)}
          onConfirm={(pmId, amt) => void handleSettle(pmId, amt)}
        />
      ) : null}

      {voidOrder ? (
        <OrderVoidModal
          order={voidOrder}
          busy={busy}
          onCancel={() => setVoidOrder(null)}
          onConfirm={(p) => void handleVoid(p)}
        />
      ) : null}
    </div>
  );
}
