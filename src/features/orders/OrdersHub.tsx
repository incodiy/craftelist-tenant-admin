"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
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

function formatRp(val?: string | null): string {
  return `Rp ${Math.round(Number(val ?? 0)).toLocaleString("id-ID")}`;
}

function statusTone(status: string): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "COMPLETED" || status === "READY") return "success";
  if (status === "AWAITING_VERIFICATION" || status === "PENDING_PAYMENT") return "warning";
  if (status === "VOIDED" || status === "REFUNDED" || status === "EXPIRED") return "danger";
  if (status === "CONFIRMED" || status === "IN_PRODUCTION") return "info";
  return "neutral";
}

export function OrdersHub() {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [settleOrder, setSettleOrder] = useState<OrderRecord | null>(null);
  const [voidOrder, setVoidOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token || !tenantId) return;
    setLoading(true);
    setError(null);
    try {
      const auth = { token, tenantId };
      const [oRes, pmRes] = await Promise.all([
        listOrders(auth, { status: statusFilter || undefined }),
        tenantRequest<PaymentMethodOption[]>("/masters/payment-methods", { method: "GET" }, auth),
      ]);
      setOrders(oRes.data ?? []);
      setPaymentMethods(pmRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar pesanan.");
    } finally {
      setLoading(false);
    }
  }, [token, tenantId, statusFilter]);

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

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pesanan &amp; Pre-Order</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Verifikasi bukti transfer manual, progres produksi PO, pelunasan sisa piutang, dan void/refund (`SP-09`).
          </p>
        </div>
        <Link
          href="/orders/po-quotas"
          className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-semibold hover:border-[var(--primary)]"
        >
          Atur Kuota Harian PO →
        </Link>
      </header>

      <div className="flex flex-wrap gap-2">
        {[
          { val: "", label: "Semua" },
          { val: "AWAITING_VERIFICATION", label: "Menunggu Bukti" },
          { val: "CONFIRMED", label: "Confirmed" },
          { val: "IN_PRODUCTION", label: "In Production" },
          { val: "READY", label: "Siap Ambil" },
          { val: "COMPLETED", label: "Selesai" },
          { val: "VOIDED", label: "Void" },
        ].map((f) => (
          <ActionButton
            key={f.val || "all"}
            type="button"
            onClick={() => setStatusFilter(f.val)}
            className={statusFilter === f.val ? "text-xs" : "text-xs opacity-60"}
          >
            {f.label}
          </ActionButton>
        ))}
      </div>

      {error ? <ErrorState message={error} onRetry={() => void loadData()} /> : null}

      {loading ? (
        <SkeletonBlock className="h-48 w-full" />
      ) : orders.length === 0 ? (
        <EmptyState
          title="Belum ada pesanan"
          description="Buat transaksi baru melalui menu Web POS untuk mulai melihat pesanan di sini."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {orders.map((r) => (
            <SurfaceCard key={r.id} className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/orders/${r.id}`}
                  className="font-mono text-sm font-bold text-[var(--primary)] underline"
                >
                  {r.order_no}
                </Link>
                <div className="flex items-center gap-2">
                  <StatusBadge label={r.order_type} tone="neutral" />
                  <StatusBadge label={r.status} tone={statusTone(r.status)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                <div>
                  <div className="text-[var(--text-muted)]">Total</div>
                  <div className="font-semibold">{formatRp(r.total_amount)}</div>
                </div>
                <div>
                  <div className="text-[var(--text-muted)]">Dibayar</div>
                  <div>{formatRp(r.paid_amount)}</div>
                  {Number(r.balance_due) > 0 ? (
                    <div className="text-[var(--warning)]">Sisa {formatRp(r.balance_due)}</div>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-2">
                {r.status === "AWAITING_VERIFICATION" ? (
                  <>
                    <ActionButton
                      type="button"
                      disabled={busy}
                      onClick={() => void handleVerify(r.id, "APPROVE")}
                      className="text-xs"
                    >
                      Setujui
                    </ActionButton>
                    <ActionButton
                      type="button"
                      disabled={busy}
                      onClick={() => void handleVerify(r.id, "REJECT")}
                      className="text-xs opacity-70"
                    >
                      Tolak
                    </ActionButton>
                  </>
                ) : null}
                {r.status === "CONFIRMED" ? (
                  <ActionButton
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAdvance(r.id, "IN_PRODUCTION")}
                    className="text-xs"
                  >
                    Mulai Produksi
                  </ActionButton>
                ) : null}
                {r.status === "IN_PRODUCTION" ? (
                  <ActionButton
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAdvance(r.id, "READY")}
                    className="text-xs"
                  >
                    Tandai Siap
                  </ActionButton>
                ) : null}
                {r.status === "READY" ? (
                  <ActionButton
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      Number(r.balance_due) > 0
                        ? setSettleOrder(r)
                        : void handleAdvance(r.id, "COMPLETED")
                    }
                    className="text-xs"
                  >
                    {Number(r.balance_due) > 0 ? "Lunasi & Serahkan" : "Serahkan"}
                  </ActionButton>
                ) : null}
                {!["VOIDED", "REFUNDED", "EXPIRED"].includes(r.status) ? (
                  <ActionButton
                    type="button"
                    disabled={busy}
                    onClick={() => setVoidOrder(r)}
                    className="text-xs opacity-75"
                  >
                    Void/Refund
                  </ActionButton>
                ) : null}
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}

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
