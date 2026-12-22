"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CraftStatusPill, CraftTable } from "@craftelist/ui";
import {
  EmptyState,
  ErrorState,
  SurfaceCard,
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

interface PaymentMethodOption {
  id: string;
  name: string;
}

type OrderTableRow = OrderRecord & Record<string, unknown>;

function formatRp(val?: string | null): string {
  return `Rp ${Math.round(Number(val ?? 0)).toLocaleString("id-ID")}`;
}

function pillTone(status: string): "on" | "wait" | "off" {
  if (status === "COMPLETED" || status === "READY" || status === "CONFIRMED") return "on";
  if (status === "AWAITING_VERIFICATION" || status === "PENDING_PAYMENT" || status === "IN_PRODUCTION") return "wait";
  return "off";
}

export function OrdersHub() {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [settleOrder, setSettleOrder] = useState<OrderRecord | null>(null);
  const [voidOrder, setVoidOrder] = useState<OrderRecord | null>(null);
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

  const metrics = useMemo(() => {
    const awaiting = orders.filter((o) => o.status === "AWAITING_VERIFICATION" || o.status === "PENDING_PAYMENT").length;
    const active = orders.filter((o) => o.status === "CONFIRMED" || o.status === "IN_PRODUCTION" || o.status === "READY").length;
    const outstanding = orders
      .filter((o) => !["VOIDED", "REFUNDED", "EXPIRED"].includes(o.status))
      .reduce((acc, o) => acc + Math.max(0, Number(o.balance_due ?? 0)), 0);
    return { total: orders.length, awaiting, active, outstanding };
  }, [orders]);

  const rows = orders as OrderTableRow[];

  if (!token || !tenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk melihat daftar pesanan dan verifikasi pembayaran PO."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-white"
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
          <Link
            href="/orders/po-quotas"
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] shadow-sm transition hover:bg-[var(--surface-elevated)]"
          >
            Atur Kuota PO
          </Link>
          <Link
            href="/pos"
            className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[var(--primary-hover)]"
          >
            + Pesanan Baru
          </Link>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SurfaceCard className="p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Total Pesanan</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight tabular-nums">{metrics.total}</p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Menunggu Pembayaran / Bukti</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[var(--warning)] tabular-nums">{metrics.awaiting}</p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Sedang Diproses / Siap</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[var(--info)] tabular-nums">{metrics.active}</p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Total Sisa Piutang PO</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[var(--primary)] tabular-nums">{formatRp(String(metrics.outstanding))}</p>
        </SurfaceCard>
      </div>

      {error ? <ErrorState message={error} onRetry={() => void loadData()} /> : null}

      {/* Gold-Standard @incodiy/cavable CraftTable */}
      <CraftTable<OrderTableRow>
        tableId="tenant-orders-hub"
        tier="enterprise"
        language="id"
        data={rows}
        isLoading={loading}
        searchPlaceholder="Cari nomor pesanan, tipe, atau status..."
        emptyMessage="Belum ada pesanan. Buat transaksi melalui Web POS atau Storefront publik."
        enableExport
        exportFilename="craftelist-orders"
        enableColumnToggle
        enableViewModeSwitch
        enableFilterSwitch
        onRefresh={() => void loadData()}
        defaultSort={{ key: "created_at", direction: "desc" }}
        filterChips={[
          { id: "awaiting", label_id: "Menunggu Verifikasi", label_en: "Awaiting", filterFn: (r) => r.status === "AWAITING_VERIFICATION" },
          { id: "confirmed", label_id: "Confirmed", label_en: "Confirmed", filterFn: (r) => r.status === "CONFIRMED" },
          { id: "in_prod", label_id: "Produksi", label_en: "In Production", filterFn: (r) => r.status === "IN_PRODUCTION" },
          { id: "ready", label_id: "Siap Ambil", label_en: "Ready", filterFn: (r) => r.status === "READY" },
          { id: "completed", label_id: "Selesai", label_en: "Completed", filterFn: (r) => r.status === "COMPLETED" },
        ]}
        columns={[
          {
            key: "order_no",
            label_id: "No. Pesanan",
            label_en: "Order No",
            sortable: true,
            render: (_val, row) => (
              <Link
                href={`/orders/${row.id}`}
                className="font-mono text-xs font-bold text-[var(--primary)] hover:underline"
              >
                {row.order_no}
              </Link>
            ),
          },
          {
            key: "order_type",
            label_id: "Tipe",
            label_en: "Type",
            sortable: true,
            filterType: "select",
            render: (val) => (
              <span className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                {String(val)}
              </span>
            ),
          },
          {
            key: "status",
            label_id: "Status",
            label_en: "Status",
            sortable: true,
            filterType: "select",
            render: (val) => (
              <CraftStatusPill tone={pillTone(String(val))}>
                {String(val).replaceAll("_", " ")}
              </CraftStatusPill>
            ),
          },
          {
            key: "pickup_date",
            label_id: "Jadwal Ambil",
            label_en: "Pickup Date",
            sortable: true,
            render: (val) => (
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                {val ? String(val) : "Hari ini"}
              </span>
            ),
          },
          {
            key: "total_amount",
            label_id: "Total",
            label_en: "Total",
            sortable: true,
            align: "right",
            render: (val) => (
              <span className="font-mono text-xs font-bold tabular-nums">
                {formatRp(String(val ?? 0))}
              </span>
            ),
          },
          {
            key: "balance_due",
            label_id: "Sisa Piutang",
            label_en: "Balance Due",
            sortable: true,
            align: "right",
            render: (val) => {
              const num = Number(val ?? 0);
              return (
                <span className={`font-mono text-xs font-semibold tabular-nums ${num > 0 ? "text-[var(--warning)]" : "text-[var(--text-muted)]"}`}>
                  {num > 0 ? formatRp(String(num)) : "Lunas"}
                </span>
              );
            },
          },
        ]}
        actions={(row) => (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {row.status === "AWAITING_VERIFICATION" ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleVerify(row.id, "APPROVE")}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  Setujui
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleVerify(row.id, "REJECT")}
                  className="rounded-lg border border-rose-500/30 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
                >
                  Tolak
                </button>
              </>
            ) : null}
            {row.status === "CONFIRMED" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAdvance(row.id, "IN_PRODUCTION")}
                className="rounded-lg bg-[var(--primary)] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                Produksi
              </button>
            ) : null}
            {row.status === "IN_PRODUCTION" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAdvance(row.id, "READY")}
                className="rounded-lg bg-[var(--info)] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                Siap Ambil
              </button>
            ) : null}
            {row.status === "READY" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  Number(row.balance_due) > 0
                    ? setSettleOrder(row)
                    : void handleAdvance(row.id, "COMPLETED")
                }
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {Number(row.balance_due) > 0 ? "Lunasi" : "Serahkan"}
              </button>
            ) : null}
            {!["VOIDED", "REFUNDED", "EXPIRED"].includes(row.status) ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => setVoidOrder(row)}
                className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] disabled:opacity-50"
              >
                Void
              </button>
            ) : null}
          </div>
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
