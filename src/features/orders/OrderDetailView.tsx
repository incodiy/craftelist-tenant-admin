"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { CraftReservationCountdown } from "@craftelist/ui/payment";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  formatIdr,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import {
  addOrderPayment,
  getOrderDetail,
  makeIdemKey,
  transitionOrderStatus,
  verifyOrderPayment,
  voidOrRefundOrder,
} from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  OrderVoidModal,
  SettleBalanceModal,
  type PaymentMethodRef,
} from "./OrderActionsModals";
import {
  getOrderRoleFlags,
  ORDER_STATUS_META,
  TERMINAL_ORDER_STATUSES,
} from "./orderColumns";
import { OrderNotifyBar } from "./OrderNotifyBar";
import { PaymentProofModal } from "./PaymentProofModal";

export function OrderDetailView({ orderId }: { orderId: string }) {
  const queryClient = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const [settleOpen, setSettleOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [proofAssetId, setProofAssetId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const auth = { token, tenantId };
  const detailQuery = useQuery({
    queryKey: ["order-detail", tenantId, orderId],
    queryFn: () => getOrderDetail(auth, orderId),
    enabled: Boolean(token && tenantId),
  });

  const pmQuery = useQuery({
    queryKey: ["payment-methods", tenantId],
    queryFn: () =>
      tenantRequest<PaymentMethodRef[]>("/masters/payment-methods?per_page=50", { method: "GET" }, auth),
    enabled: Boolean(token && tenantId),
    staleTime: 5 * 60_000,
  });

  const refreshOrder = async () => {
    await queryClient.invalidateQueries({ queryKey: ["order-detail", tenantId, orderId] });
    await queryClient.invalidateQueries({ queryKey: ["orders", tenantId] });
  };

  if (!token || !tenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk melihat dan mengelola detail pesanan."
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

  if (detailQuery.isLoading) return <SkeletonBlock className="h-56 w-full" />;
  const order = detailQuery.data?.data;
  if (detailQuery.isError || !order) {
    return (
      <ErrorState
        message={
          detailQuery.error instanceof Error
            ? detailQuery.error.message
            : "Pesanan tidak ditemukan."
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const meta = ORDER_STATUS_META[order.status] ?? { label: order.status, tone: "neutral" as const };
  const { canVerifyOrSettle, canAdvanceKitchen, canVoidOrRefund } = getOrderRoleFlags(activeRole);
  const isTerminal = TERMINAL_ORDER_STATUSES.includes(order.status);
  const balancePositive = Number(order.balance_due ?? 0) > 0;
  const pendingPayment = (order.payments ?? []).find(
    (p) => p.verification_status === "PENDING_MANUAL",
  );
  const paymentMethods = pmQuery.data?.data ?? [];

  async function runAction(fn: () => Promise<unknown>) {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
      await refreshOrder();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal memproses aksi pesanan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/orders" className="text-xs font-semibold text-[var(--primary)] hover:underline">
          ← Kembali ke Pesanan &amp; PO
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton type="button" onClick={() => window.print()} className="opacity-85">
            Cetak Struk
          </ActionButton>
          {!isTerminal && canVoidOrRefund ? (
            <ActionButton
              type="button"
              disabled={busy}
              onClick={() => setVoidOpen(true)}
              className="border border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
            >
              Void / Refund
            </ActionButton>
          ) : null}
        </div>
      </div>

      {actionError ? <ErrorState message={actionError} onRetry={() => setActionError(null)} /> : null}

      <SurfaceCard className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-mono text-xl font-bold text-[var(--text)]">{order.order_no}</h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {order.order_type} · {order.fulfillment_type} · Channel {order.channel}
              {order.pickup_date ? ` · Ambil ${order.pickup_date}` : ""}
            </p>
          </div>
          <StatusBadge label={meta.label} tone={meta.tone} dot />
        </div>

        {order.status === "PENDING_PAYMENT" && order.reservation_expires_at ? (
          <div className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-bg)] p-3 text-xs text-[var(--warning-fg)]">
            <span className="font-semibold">Batas Reservasi Kuota PO: </span>
            <CraftReservationCountdown expiresAt={order.reservation_expires_at} />
          </div>
        ) : null}

        <div className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4 font-mono tabular-nums">
          <div>
            <span className="block text-[var(--text-muted)]">Subtotal</span>
            <span className="font-semibold">{formatIdr(order.subtotal_amount)}</span>
          </div>
          <div>
            <span className="block text-[var(--text-muted)]">Ongkir / Pajak / Layanan</span>
            <span className="font-semibold">
              {formatIdr(order.delivery_fee_amount)} · {formatIdr(order.tax_amount)} ·{" "}
              {formatIdr(order.service_charge_amount)}
            </span>
          </div>
          <div>
            <span className="block text-[var(--text-muted)]">Total / Dibayar</span>
            <span className="font-bold">
              {formatIdr(order.total_amount)} / {formatIdr(order.paid_amount)}
            </span>
          </div>
          <div>
            <span className="block text-[var(--text-muted)]">Sisa / Titipan DP</span>
            <span className="font-bold text-[var(--primary)]">
              {formatIdr(order.balance_due)} / {formatIdr(order.deposit_liability_amount)}
            </span>
          </div>
        </div>

        {order.customer_name || order.customer_phone || order.delivery_address ? (
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <div>
              <span className="font-semibold text-[var(--text-muted)]">Pelanggan: </span>
              <span>
                {order.customer_name ?? "-"}
                {order.customer_phone ? ` (${order.customer_phone})` : ""}
              </span>
            </div>
            {order.delivery_address ? (
              <div>
                <span className="font-semibold text-[var(--text-muted)]">Alamat Kirim: </span>
                <span>{order.delivery_address}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        {order.notes ? (
          <p className="rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-muted)]">
            <strong className="text-[var(--text)]">Catatan:</strong> {order.notes}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2 print:hidden">
          {pendingPayment && canVerifyOrSettle ? (
            <>
              {pendingPayment.proof_asset_id ? (
                <ActionButton
                  type="button"
                  onClick={() => setProofAssetId(pendingPayment.proof_asset_id ?? null)}
                >
                  Lihat Bukti Transfer
                </ActionButton>
              ) : null}
              <ActionButton
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(() =>
                    verifyOrderPayment(auth, order.id, pendingPayment.id, "APPROVE"),
                  )
                }
              >
                Setujui Pembayaran
              </ActionButton>
              <ActionButton
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(() =>
                    verifyOrderPayment(auth, order.id, pendingPayment.id, "REJECT"),
                  )
                }
                className="opacity-80"
              >
                Tolak Bukti
              </ActionButton>
            </>
          ) : null}
          {order.status === "CONFIRMED" && canAdvanceKitchen ? (
            <ActionButton
              type="button"
              disabled={busy}
              onClick={() => void runAction(() => transitionOrderStatus(auth, order.id, "IN_PRODUCTION"))}
            >
              Mulai Produksi
            </ActionButton>
          ) : null}
          {order.status === "IN_PRODUCTION" && canAdvanceKitchen ? (
            <ActionButton
              type="button"
              disabled={busy}
              onClick={() => void runAction(() => transitionOrderStatus(auth, order.id, "READY"))}
            >
              Tandai Siap Ambil
            </ActionButton>
          ) : null}
          {order.status === "READY" && canVerifyOrSettle ? (
            <ActionButton
              type="button"
              disabled={busy}
              onClick={() =>
                balancePositive
                  ? setSettleOpen(true)
                  : void runAction(() => transitionOrderStatus(auth, order.id, "COMPLETED"))
              }
            >
              {balancePositive ? "Lunasi & Serahkan" : "Serahkan & Selesaikan"}
            </ActionButton>
          ) : null}
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-2">
        <h2 className="text-sm font-bold">Item Pesanan</h2>
        {(order.items ?? []).map((it) => (
          <div
            key={it.id}
            className="flex items-start justify-between gap-3 border-b border-[var(--border)] py-2.5 text-xs last:border-b-0"
          >
            <div className="space-y-1">
              <div className="font-semibold">
                {it.name_snapshot} ({it.sku_snapshot}) × {Number(it.qty)}
              </div>
              {it.modifiers && it.modifiers.length > 0 ? (
                <div className="space-y-0.5 pl-3 text-[11px] text-[var(--text-muted)]">
                  {it.modifiers.map((m) => (
                    <div key={m.id}>
                      + {m.modifier_name} ({formatIdr(m.price_delta)})
                    </div>
                  ))}
                </div>
              ) : null}
              {it.notes ? (
                <div className="text-[var(--text-muted)]">Catatan: {it.notes}</div>
              ) : null}
            </div>
            <div className="font-mono font-semibold tabular-nums">{formatIdr(it.line_total)}</div>
          </div>
        ))}
      </SurfaceCard>

      <SurfaceCard className="space-y-2">
        <h2 className="text-sm font-bold">Riwayat Pembayaran</h2>
        {(order.payments ?? []).length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Belum ada pembayaran tercatat.</p>
        ) : (
          (order.payments ?? []).map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] py-2 text-xs last:border-b-0"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{p.payment_kind}</span>
                <StatusBadge label={p.verification_status} tone="neutral" />
                {p.proof_asset_id ? (
                  <button
                    type="button"
                    onClick={() => setProofAssetId(p.proof_asset_id ?? null)}
                    className="font-semibold text-[var(--primary)] hover:underline"
                  >
                    Lihat Bukti
                  </button>
                ) : null}
              </div>
              <span className="font-mono font-semibold tabular-nums">{formatIdr(p.amount)}</span>
            </div>
          ))
        )}
      </SurfaceCard>

      <OrderNotifyBar
        auth={auth}
        orderId={order.id}
        orderStatus={order.status}
        customerPhone={order.customer_phone}
      />

      {settleOpen ? (
        <SettleBalanceModal
          order={order}
          paymentMethods={paymentMethods}
          busy={busy}
          onCancel={() => setSettleOpen(false)}
          onConfirm={(pmId, amt, requiresManual) =>
            void runAction(async () => {
              await addOrderPayment(
                auth,
                order.id,
                { payment_method_id: pmId, payment_kind: "BALANCE_SETTLEMENT", amount: amt },
                makeIdemKey("po-settle"),
              );
              if (!requiresManual && Number(amt) >= Number(order.balance_due ?? 0)) {
                await transitionOrderStatus(auth, order.id, "COMPLETED");
              }
              setSettleOpen(false);
            })
          }
        />
      ) : null}

      {voidOpen ? (
        <OrderVoidModal
          order={order}
          busy={busy}
          onCancel={() => setVoidOpen(false)}
          onConfirm={(payload) =>
            void runAction(async () => {
              await voidOrRefundOrder(auth, order.id, payload, makeIdemKey("ord-void"));
              setVoidOpen(false);
            })
          }
        />
      ) : null}

      {proofAssetId ? (
        <PaymentProofModal
          assetId={proofAssetId}
          orderNo={order.order_no}
          onClose={() => setProofAssetId(null)}
        />
      ) : null}
    </div>
  );
}
