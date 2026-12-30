"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { CraftReservationCountdown } from "@craftelist/ui/payment";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton, EmptyState, ErrorState, FeedbackBanner, formatIdr,
  Printer, RowActions, SkeletonBlock, StatusBadge, SurfaceCard,
} from "@craftelist/ui/primitives";
import { PosReceiptPreview } from "@/features/pos/PosReceiptPreview";
import {
  addOrderPayment, getOrderDetail, listShifts, makeIdemKey, transitionOrderStatus,
  verifyOrderPayment, voidOrRefundOrder, type OrderItem, type OrderPayment,
} from "@/lib/f5-api";
import { getPosTenantProfile, listPosOutlets, listPosPaymentMethods } from "@/lib/pos-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { OrderPaymentModal, OrderVerifyModal, OrderVoidModal } from "./OrderActionsModals";
import {
  CHANNEL_LABELS, FULFILLMENT_LABELS, formatOrderDateTime, getOrderRoleFlags,
  hasPositiveBalance, humanizeLabel, ORDER_STATUS_META, ORDER_TYPE_LABELS,
  PAYMENT_KIND_LABELS, PRODUCTION_STATUS_META, TERMINAL_ORDER_STATUSES, VERIFICATION_META,
} from "./orderColumns";
import { OrderDeliveryCard } from "./OrderDeliveryCard";
import { OrderLifecycleStepper } from "./OrderLifecycleStepper";
import { OrderMarginCard } from "./OrderMarginCard";
import { OrderNotifyBar } from "./OrderNotifyBar";
import { OrderItemDetailDrawer, OrderPaymentDetailDrawer } from "./OrderSubTableDrawers";
import { OrderTimelineCard } from "./OrderTimelineCard";
import { PaymentProofModal } from "./PaymentProofModal";

type OrderItemRow = OrderItem & Record<string, unknown>;
type OrderPaymentRow = OrderPayment & Record<string, unknown>;

export function OrderDetailView({ orderId }: { orderId: string }) {
  const queryClient = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);

  const [payOpen, setPayOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [proofAssetId, setProofAssetId] = useState<string | null>(null);
  const [viewItem, setViewItem] = useState<OrderItem | null>(null);
  const [viewPayment, setViewPayment] = useState<OrderPayment | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const auth = { token, tenantId };
  const enabled = Boolean(token && tenantId);

  const detailQuery = useQuery({ queryKey: ["order-detail", tenantId, orderId], queryFn: () => getOrderDetail(auth, orderId), enabled });
  const pmQuery = useQuery({ queryKey: ["pos-payment-methods", tenantId], queryFn: () => listPosPaymentMethods(auth), enabled, staleTime: 5 * 60_000 });
  const shiftsQuery = useQuery({ queryKey: ["open-shifts", tenantId], queryFn: () => listShifts(auth, { status: "OPEN" }), enabled, staleTime: 60_000 });
  const profileQuery = useQuery({ queryKey: ["tenant-profile", tenantId], queryFn: () => getPosTenantProfile(auth), enabled, staleTime: 5 * 60_000 });
  const outletsQuery = useQuery({ queryKey: ["pos-outlets", tenantId], queryFn: () => listPosOutlets(auth), enabled, staleTime: 5 * 60_000 });

  const refreshOrder = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["order-detail", tenantId, orderId] }),
      queryClient.invalidateQueries({ queryKey: ["orders", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["orders-summary", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["order-notif-logs", tenantId, orderId] }),
    ]);
  };

  if (!enabled) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk melihat dan mengelola detail pesanan." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">Masuk ke Craftelist →</Link>
      </SurfaceCard>
    );
  }
  if (detailQuery.isLoading) return <SkeletonBlock className="h-64 w-full rounded-2xl" />;
  const order = detailQuery.data?.data;
  if (detailQuery.isError || !order) {
    return <ErrorState message={detailQuery.error instanceof Error ? detailQuery.error.message : "Pesanan tidak ditemukan."} onRetry={() => void detailQuery.refetch()} />;
  }

  const meta = ORDER_STATUS_META[order.status] ?? { label: humanizeLabel({}, order.status), tone: "neutral" as const };
  const { canVerifyOrSettle, canAdvanceKitchen, canVoidOrRefund } = getOrderRoleFlags(activeRole);
  const isTerminal = TERMINAL_ORDER_STATUSES.includes(order.status);
  const balancePositive = hasPositiveBalance(order.balance_due);
  const pendingPayment = (order.payments ?? []).find((p) => p.verification_status === "PENDING_MANUAL");
  const paymentMethods = pmQuery.data?.data ?? [];
  const openShifts = shiftsQuery.data?.data ?? [];
  const tenantProfile = profileQuery.data?.data;
  const tenantTz = tenantProfile?.timezone || "Asia/Jakarta";
  const outlet = (outletsQuery.data?.data ?? []).find((o) => o.id === order.outlet_id);
  const canAddPayment = !isTerminal && order.status !== "COMPLETED" && order.status !== "AWAITING_VERIFICATION" && canVerifyOrSettle && balancePositive;
  const originShiftStatus = order.cashier_shift_id ? (openShifts.some((s) => s.id === order.cashier_shift_id) ? "OPEN" : "CLOSED") : "UNKNOWN";

  async function runAction(successText: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      await refreshOrder();
      setFeedback({ kind: "success", text: successText });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memproses aksi pesanan." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/orders" className="text-xs font-semibold text-[var(--primary)] hover:underline">← Kembali ke Pesanan &amp; PO</Link>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton type="button" variant="secondary" onClick={() => setReceiptOpen(true)}>
            <Printer className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" /> Cetak Struk (Thermal)
          </ActionButton>
          {!isTerminal && canVoidOrRefund ? (
            <ActionButton type="button" variant="danger" disabled={busy} onClick={() => setVoidOpen(true)}>Void / Refund</ActionButton>
          ) : null}
        </div>
      </div>

      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-xl font-bold text-[var(--text)]">{order.order_no}</h1>
              {order.queue_label ? <span className="rounded-lg bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--text)]">Antrean {order.queue_label}</span> : null}
              <StatusBadge label={meta.label} tone={meta.tone} dot />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {humanizeLabel(ORDER_TYPE_LABELS, order.order_type)} · {humanizeLabel(FULFILLMENT_LABELS, order.fulfillment_type)} · {humanizeLabel(CHANNEL_LABELS, order.channel)}
              {order.outlet_name ? ` · ${order.outlet_name}` : ""}
              {order.pickup_date ? ` · Ambil ${order.pickup_date}` : ""}
              {` · Dibuat ${formatOrderDateTime(order.created_at, tenantTz)}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            {pendingPayment && canVerifyOrSettle ? (
              <ActionButton type="button" disabled={busy} onClick={() => setVerifyOpen(true)}>Review Bukti Transfer</ActionButton>
            ) : null}
            {order.status === "CONFIRMED" && canAdvanceKitchen ? (
              <ActionButton type="button" disabled={busy} onClick={() => void runAction("Pesanan masuk produksi.", () => transitionOrderStatus(auth, order.id, "IN_PRODUCTION"))}>Mulai Produksi</ActionButton>
            ) : null}
            {order.status === "IN_PRODUCTION" && canAdvanceKitchen ? (
              <ActionButton type="button" disabled={busy} onClick={() => void runAction("Pesanan ditandai siap ambil.", () => transitionOrderStatus(auth, order.id, "READY"))}>Tandai Siap Ambil</ActionButton>
            ) : null}
            {order.status === "READY" && canVerifyOrSettle ? (
              <ActionButton type="button" disabled={busy} onClick={() => (balancePositive ? setPayOpen(true) : void runAction("Pesanan selesai diserahkan.", () => transitionOrderStatus(auth, order.id, "COMPLETED")))}>
                {balancePositive ? "Lunasi & Serahkan" : "Serahkan & Selesaikan"}
              </ActionButton>
            ) : null}
          </div>
        </div>
        <OrderLifecycleStepper order={order} timeZone={tenantTz} />
        {order.status === "PENDING_PAYMENT" && order.reservation_expires_at ? (
          <div className="rounded-xl border border-[var(--warning)]/35 bg-[var(--warning-bg)] p-3 text-xs text-[var(--warning-fg)]">
            <span className="font-semibold">Batas Reservasi Kuota / Stok: </span>
            <CraftReservationCountdown expiresAt={order.reservation_expires_at} />
          </div>
        ) : null}
      </SurfaceCard>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {pmQuery.isError ? <ErrorState message="Gagal memuat daftar metode pembayaran." onRetry={() => void pmQuery.refetch()} /> : null}
      {shiftsQuery.isError ? <ErrorState message="Gagal memuat status shift kasir aktif." onRetry={() => void shiftsQuery.refetch()} /> : null}

      <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <div className="min-w-0 space-y-4">
          <SurfaceCard className="space-y-3 p-4">
            <h2 className="text-sm font-bold text-[var(--text)]">Item Pesanan</h2>
            <CraftTable<OrderItemRow>
              tableId={`order-items-${order.id}`} tier="basic" language="id"
              data={(order.items ?? []) as OrderItemRow[]} emptyMessage="Tidak ada item pada pesanan ini."
              actions={(row) => <RowActions onView={() => setViewItem(row)} viewLabel={`Detail item ${row.name_snapshot}`} />}
              columns={[
                {
                  key: "name_snapshot", label_id: "Produk", label_en: "Product", sortable: true,
                  render: (_v, row) => (
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-[var(--text)]">{row.name_snapshot}</div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">{row.sku_snapshot}</div>
                      {row.modifiers?.length ? <div className="text-[11px] text-[var(--text-muted)]">{row.modifiers.map((m) => `+ ${m.modifier_name} (${formatIdr(m.price_delta)})`).join(" · ")}</div> : null}
                      {row.notes ? <div className="text-[11px] italic text-[var(--text-muted)]">Catatan: {row.notes}</div> : null}
                    </div>
                  ),
                },
                { key: "qty", label_id: "Qty", label_en: "Qty", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{Number(v ?? 0)}</span> },
                { key: "unit_price_snapshot", label_id: "Harga", label_en: "Price", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v ?? "0"))}</span> },
                { key: "line_total", label_id: "Subtotal", label_en: "Subtotal", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v ?? "0"))}</span> },
              ]}
            />
          </SurfaceCard>

          <SurfaceCard className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text)]">Riwayat Pembayaran</h2>
              {canAddPayment ? <ActionButton type="button" onClick={() => setPayOpen(true)}>+ Catat Pembayaran / DP</ActionButton> : null}
            </div>
            <CraftTable<OrderPaymentRow>
              tableId={`order-payments-${order.id}`} tier="basic" language="id"
              data={(order.payments ?? []) as OrderPaymentRow[]} emptyMessage="Belum ada pembayaran tercatat."
              actions={(row) => (
                <RowActions onView={() => setViewPayment(row)} viewLabel="Detail pembayaran"
                  primaryAction={row.proof_asset_id ? <button type="button" onClick={() => setProofAssetId(row.proof_asset_id ?? null)} className="rounded-lg border border-[var(--border)] px-2 py-1 text-[11px] font-semibold text-[var(--primary)]">Bukti</button> : undefined} />
              )}
              columns={[
                { key: "payment_kind", label_id: "Jenis", label_en: "Kind", render: (v) => <span className="text-xs font-semibold">{humanizeLabel(PAYMENT_KIND_LABELS, String(v ?? ""))}</span> },
                {
                  key: "verification_status", label_id: "Verifikasi", label_en: "Verification",
                  render: (v) => { const vm = VERIFICATION_META[String(v ?? "")] ?? { label: humanizeLabel({}, String(v ?? "")), tone: "neutral" as const }; return <StatusBadge label={vm.label} tone={vm.tone} dot />; },
                },
                { key: "paid_at", label_id: "Waktu", label_en: "Time", render: (v) => <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">{formatOrderDateTime(String(v ?? ""), tenantTz)}</span> },
                { key: "amount", label_id: "Nominal", label_en: "Amount", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v ?? "0"))}</span> },
              ]}
            />
          </SurfaceCard>

          {(order.production_batches ?? []).length > 0 ? (
            <SurfaceCard className="space-y-2.5 p-4">
              <h2 className="text-sm font-bold text-[var(--text)]">Batch Produksi Terkait</h2>
              <div className="divide-y divide-[var(--border)] text-xs">
                {(order.production_batches ?? []).map((b) => {
                  const bm = PRODUCTION_STATUS_META[b.status] ?? { label: humanizeLabel({}, b.status), tone: "neutral" as const };
                  return (
                    <div key={b.batch_id} className="flex items-center justify-between gap-2 py-2">
                      <Link href="/production" className="font-mono font-bold text-[var(--primary)] hover:underline">{b.batch_code}</Link>
                      <span className="font-mono text-[var(--text-muted)] tabular-nums">Alokasi {Number(b.allocated_qty)} unit</span>
                      <StatusBadge label={bm.label} tone={bm.tone} dot />
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>
          ) : null}

          <OrderDeliveryCard auth={auth} order={order} timeZone={tenantTz} canEdit={!isTerminal && (canVerifyOrSettle || canAdvanceKitchen)} onUpdated={refreshOrder} />
          <OrderNotifyBar auth={auth} orderId={order.id} orderStatus={order.status} customerPhone={order.customer_phone} customerEmail={order.customer_email} onSent={() => void queryClient.invalidateQueries({ queryKey: ["order-notif-logs", tenantId, orderId] })} />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <SurfaceCard className="space-y-3 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Ringkasan Finansial</h3>
            <div className="space-y-1.5 font-mono text-xs tabular-nums">
              <div className="flex justify-between"><span className="font-sans text-[var(--text-muted)]">Subtotal</span><span>{formatIdr(order.subtotal_amount)}</span></div>
              <div className="flex justify-between"><span className="font-sans text-[var(--text-muted)]">Diskon</span><span>-{formatIdr(order.discount_amount)}</span></div>
              <div className="flex justify-between"><span className="font-sans text-[var(--text-muted)]">Ongkir / Pajak / Layanan</span><span>{formatIdr(order.delivery_fee_amount)} / {formatIdr(order.tax_amount)} / {formatIdr(order.service_charge_amount)}</span></div>
              <div className="flex justify-between border-t border-[var(--border)] pt-2 text-sm font-bold"><span className="font-sans">Total Tagihan</span><span>{formatIdr(order.total_amount)}</span></div>
              <div className="flex justify-between text-[var(--success-fg)]"><span className="font-sans">Sudah Dibayar</span><span>{formatIdr(order.paid_amount)}</span></div>
              <div className="flex justify-between font-bold text-[var(--primary)]"><span className="font-sans">Sisa Tagihan</span><span>{formatIdr(order.balance_due)}</span></div>
              <div className="flex justify-between text-[var(--text-muted)]"><span className="font-sans">Titipan DP</span><span>{formatIdr(order.deposit_liability_amount)}</span></div>
            </div>
            {(order.customer_name || order.customer_phone || order.customer_email || order.delivery_address || order.notes) ? (
              <div className="space-y-1 border-t border-[var(--border)] pt-3 text-xs">
                <p className="font-semibold text-[var(--text)]">{order.customer_name ?? "Pelanggan Umum"}</p>
                {order.customer_phone ? <p className="font-mono text-[var(--text-muted)]">{order.customer_phone}</p> : null}
                {order.customer_email ? <p className="text-[var(--text-muted)]">{order.customer_email}</p> : null}
                {order.delivery_address ? <p className="text-[var(--text-muted)]">{order.delivery_address}</p> : null}
                {order.notes ? <p className="rounded-lg bg-[var(--surface-elevated)] p-2 text-[var(--text-muted)]"><strong className="text-[var(--text)]">Catatan:</strong> {order.notes}</p> : null}
              </div>
            ) : null}
            {canAddPayment ? <ActionButton type="button" className="w-full" onClick={() => setPayOpen(true)}>+ Catat Pembayaran / DP</ActionButton> : null}
          </SurfaceCard>

          <OrderMarginCard order={order} />
          <OrderTimelineCard auth={auth} orderId={order.id} timeZone={tenantTz} />
        </aside>
      </div>

      {receiptOpen ? (
        <PosReceiptPreview auth={auth} order={order} tenantName={tenantProfile?.business_name || ""} outletName={outlet?.name || order.outlet_name || ""} outletAddress={outlet?.address} timezone={tenantTz} onClose={() => setReceiptOpen(false)} />
      ) : null}
      {payOpen ? (
        <OrderPaymentModal order={order} paymentMethods={paymentMethods} openShifts={openShifts} busy={busy} onCancel={() => setPayOpen(false)}
          onConfirm={(payload) => void runAction("Pembayaran pesanan berhasil dicatat.", async () => { await addOrderPayment(auth, order.id, payload, makeIdemKey("ord-pay")); setPayOpen(false); })} />
      ) : null}
      {verifyOpen && pendingPayment ? (
        <OrderVerifyModal order={order} payment={pendingPayment} busy={busy} onCancel={() => setVerifyOpen(false)} onOpenProof={(aid) => setProofAssetId(aid)}
          onDecision={(decision, notes) => void runAction(decision === "APPROVE" ? "Pembayaran disetujui." : "Bukti pembayaran ditolak.", async () => { await verifyOrderPayment(auth, order.id, pendingPayment.id, decision, notes); setVerifyOpen(false); })} />
      ) : null}
      {voidOpen ? (
        <OrderVoidModal order={order} paymentMethods={paymentMethods} originShiftStatus={originShiftStatus} busy={busy} onCancel={() => setVoidOpen(false)}
          onConfirm={(payload) => void runAction("Aksi void/refund berhasil diproses.", async () => { await voidOrRefundOrder(auth, order.id, payload, makeIdemKey("ord-void")); setVoidOpen(false); })} />
      ) : null}
      {proofAssetId ? <PaymentProofModal assetId={proofAssetId} orderNo={order.order_no} onClose={() => setProofAssetId(null)} /> : null}
      <OrderItemDetailDrawer item={viewItem} onClose={() => setViewItem(null)} />
      <OrderPaymentDetailDrawer payment={viewPayment} timeZone={tenantTz} onClose={() => setViewPayment(null)} onOpenProof={setProofAssetId} />
    </div>
  );
}
