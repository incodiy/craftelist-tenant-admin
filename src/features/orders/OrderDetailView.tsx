"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { CraftReservationCountdown } from "@craftelist/ui/payment";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton, EmptyState, ErrorState, formatIdr, RowActions, SkeletonBlock, StatusBadge, SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import {
  addOrderPayment,
  getOrderDetail,
  makeIdemKey,
  transitionOrderStatus,
  verifyOrderPayment,
  voidOrRefundOrder,
  type OrderItem,
  type OrderPayment,
} from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  OrderVoidModal,
  SettleBalanceModal,
  type PaymentMethodRef,
} from "./OrderActionsModals";
import {
  CHANNEL_LABELS,
  FULFILLMENT_LABELS,
  getOrderRoleFlags,
  humanizeLabel,
  ORDER_STATUS_META,
  ORDER_TYPE_LABELS,
  PAYMENT_KIND_LABELS,
  TERMINAL_ORDER_STATUSES,
  VERIFICATION_META,
} from "./orderColumns";
import { OrderDeliveryCard } from "./OrderDeliveryCard";
import { OrderNotifyBar } from "./OrderNotifyBar";
import { PaymentProofModal } from "./PaymentProofModal";
import { OrderItemDetailDrawer, OrderPaymentDetailDrawer } from "./OrderSubTableDrawers";

type OrderItemRow = OrderItem & Record<string, unknown>;
type OrderPaymentRow = OrderPayment & Record<string, unknown>;

export function OrderDetailView({ orderId }: { orderId: string }) {
  const queryClient = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const [settleOpen, setSettleOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [proofAssetId, setProofAssetId] = useState<string | null>(null);
  const [viewItem, setViewItem] = useState<OrderItem | null>(null);
  const [viewPayment, setViewPayment] = useState<OrderPayment | null>(null);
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
              {humanizeLabel(ORDER_TYPE_LABELS, order.order_type)} ·{" "}
              {humanizeLabel(FULFILLMENT_LABELS, order.fulfillment_type)} · Kanal{" "}
              {humanizeLabel(CHANNEL_LABELS, order.channel)}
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

      <div className="space-y-2">
        <h2 className="text-sm font-bold text-[var(--text)]">Item Pesanan</h2>
        <CraftTable<OrderItemRow>
          tableId={`order-items-${order.id}`}
          tier="basic"
          language="id"
          data={(order.items ?? []) as OrderItemRow[]}
          emptyMessage="Tidak ada item pada pesanan ini."
          actions={(row) => (
            <RowActions onView={() => setViewItem(row)} viewLabel={`Detail item ${row.name_snapshot}`} />
          )}
          columns={[
            {
              key: "name_snapshot",
              label_id: "Produk",
              label_en: "Product",
              sortable: true,
              render: (_v, row) => (
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-[var(--text)]">{row.name_snapshot}</div>
                  <div className="font-mono text-[10px] text-[var(--text-muted)]">{row.sku_snapshot}</div>
                  {row.modifiers && row.modifiers.length > 0 ? (
                    <div className="pt-0.5 text-[11px] text-[var(--text-muted)]">
                      {row.modifiers.map((m) => `+ ${m.modifier_name} (${formatIdr(m.price_delta)})`).join(" · ")}
                    </div>
                  ) : null}
                  {row.notes ? (
                    <div className="text-[11px] italic text-[var(--text-muted)]">Catatan: {row.notes}</div>
                  ) : null}
                </div>
              ),
            },
            {
              key: "qty",
              label_id: "Jumlah",
              label_en: "Qty",
              align: "right",
              render: (v) => <span className="font-mono text-xs tabular-nums">{Number(v ?? 0)}</span>,
            },
            {
              key: "unit_price_snapshot",
              label_id: "Harga Satuan",
              label_en: "Unit Price",
              align: "right",
              render: (v) => (
                <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                  {formatIdr(String(v ?? "0"))}
                </span>
              ),
            },
            {
              key: "line_total",
              label_id: "Subtotal",
              label_en: "Subtotal",
              align: "right",
              render: (v) => (
                <span className="font-mono text-xs font-bold text-[var(--text)] tabular-nums">
                  {formatIdr(String(v ?? "0"))}
                </span>
              ),
            },
          ]}
        />
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-bold text-[var(--text)]">Riwayat Pembayaran</h2>
        <CraftTable<OrderPaymentRow>
          tableId={`order-payments-${order.id}`}
          tier="basic"
          language="id"
          data={(order.payments ?? []) as OrderPaymentRow[]}
          emptyMessage="Belum ada pembayaran tercatat."
          actions={(row) => (
            <RowActions
              onView={() => setViewPayment(row)}
              viewLabel="Detail pembayaran"
              primaryAction={
                row.proof_asset_id ? (
                  <button type="button" onClick={() => setProofAssetId(row.proof_asset_id ?? null)} className="rounded-lg border border-[var(--border)] px-2 py-1 text-[11px] font-semibold text-[var(--primary)] hover:border-[var(--primary)]/50">
                    Bukti
                  </button>
                ) : undefined
              }
            />
          )}
          columns={[
            {
              key: "payment_kind",
              label_id: "Jenis Pembayaran",
              label_en: "Payment Kind",
              render: (v) => (
                <span className="text-xs font-semibold text-[var(--text)]">
                  {humanizeLabel(PAYMENT_KIND_LABELS, String(v ?? ""))}
                </span>
              ),
            },
            {
              key: "verification_status",
              label_id: "Status Verifikasi",
              label_en: "Verification",
              render: (v) => {
                const key = String(v ?? "");
                const vMeta = VERIFICATION_META[key] ?? {
                  label: humanizeLabel({}, key),
                  tone: "neutral" as const,
                };
                return <StatusBadge label={vMeta.label} tone={vMeta.tone} dot />;
              },
            },
            {
              key: "amount",
              label_id: "Nominal",
              label_en: "Amount",
              align: "right",
              render: (v) => <span className="font-mono text-xs font-bold text-[var(--text)] tabular-nums">{formatIdr(String(v ?? "0"))}</span>,
            },
          ]}
        />
      </div>

      <OrderDeliveryCard
        auth={auth}
        order={order}
        canEdit={!isTerminal && (canVerifyOrSettle || canAdvanceKitchen)}
        onUpdated={refreshOrder}
      />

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
        <PaymentProofModal assetId={proofAssetId} orderNo={order.order_no} onClose={() => setProofAssetId(null)} />
      ) : null}
      <OrderItemDetailDrawer item={viewItem} onClose={() => setViewItem(null)} />
      <OrderPaymentDetailDrawer payment={viewPayment} onClose={() => setViewPayment(null)} onOpenProof={setProofAssetId} />
    </div>
  );
}
