"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ActionButton,
  CheckCircle2,
  DetailDrawer,
  EmptyState,
  ErrorState,
  Printer,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  getOrderDetail,
  listOrders,
  transitionOrderStatus,
  type OrderRecord,
} from "@/lib/f5-api";
import {
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  formatDateTimeInTz,
  formatDecimalRupiah,
} from "./pos-utils";

type TabKey = "READY" | "WAITING" | "COMPLETED";

interface PosQuickOrdersDrawerProps {
  open: boolean;
  auth: TenantAuthOptions | null;
  outletId: string;
  timezone?: string;
  onClose: () => void;
  onReprintReceipt: (order: OrderRecord) => void;
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}

export function PosQuickOrdersDrawer({
  open,
  auth,
  outletId,
  timezone,
  onClose,
  onReprintReceipt,
  onFeedback,
}: PosQuickOrdersDrawerProps) {
  const [tab, setTab] = useState<TabKey>("READY");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!auth || !outletId || !open) return;
    setLoading(true);
    setError(null);
    try {
      if (tab === "WAITING") {
        const [pendRes, awaitRes] = await Promise.all([
          listOrders(auth, { outletId, status: "PENDING_PAYMENT", perPage: 30 }),
          listOrders(auth, { outletId, status: "AWAITING_VERIFICATION", perPage: 30 }),
        ]);
        const merged = [...(pendRes.data ?? []), ...(awaitRes.data ?? [])].sort((a, b) =>
          b.created_at.localeCompare(a.created_at),
        );
        setOrders(merged);
      } else {
        const res = await listOrders(auth, { outletId, status: tab, perPage: 30 });
        setOrders(res.data ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar pesanan.");
    } finally {
      setLoading(false);
    }
  }, [auth, outletId, open, tab]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function handleHandover(order: OrderRecord) {
    if (!auth) return;
    setBusyId(order.id);
    try {
      await transitionOrderStatus(auth, order.id, "COMPLETED");
      onFeedback({ kind: "success", text: `Pesanan ${order.order_no} selesai diserahkan.` });
      await loadOrders();
    } catch (err) {
      onFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyelesaikan pesanan.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleReprint(orderId: string) {
    if (!auth) return;
    setBusyId(orderId);
    try {
      const detail = await getOrderDetail(auth, orderId);
      onReprintReceipt(detail.data);
    } catch (err) {
      onFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memuat detail struk pesanan.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-2xl"
      title="Pesanan Aktif & Cetak Ulang Struk"
      subtitle="Serahkan pesanan Siap Diambil langsung dari layar kasir tanpa membuka menu Pesanan."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-elevated)] p-1 text-xs font-semibold">
          {(
            [
              { key: "READY", label: "Siap Diserahkan" },
              { key: "WAITING", label: "Menunggu Bayar" },
              { key: "COMPLETED", label: "Selesai Terbaru" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`min-h-9 rounded-lg transition ${
                tab === item.key
                  ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-2">
            <SkeletonBlock className="h-16 w-full rounded-xl" />
            <SkeletonBlock className="h-16 w-full rounded-xl" />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadOrders()} />
        ) : orders.length === 0 ? (
          <EmptyState
            title="Belum ada pesanan di tab ini"
            description="Pesanan baru dari kasir atau storefront pada cabang aktif akan tampil otomatis di sini."
          />
        ) : (
          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {orders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-bold text-[var(--text)]">{ord.order_no}</span>
                    {ord.queue_label ? (
                      <span className="rounded bg-[var(--primary)]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--primary)]">
                        #{ord.queue_label}
                      </span>
                    ) : null}
                    <StatusBadge
                      label={ORDER_TYPE_LABELS[ord.order_type] ?? ord.order_type}
                      tone={ord.order_type === "PRE_ORDER" ? "warning" : "info"}
                    />
                    <StatusBadge
                      label={ORDER_STATUS_LABELS[ord.status] ?? ord.status}
                      tone={
                        ord.status === "COMPLETED" || ord.status === "READY"
                          ? "success"
                          : "warning"
                      }
                    />
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {ord.customer_name || "Pelanggan Umum"} · {formatDateTimeInTz(ord.created_at, timezone)}
                  </div>
                  <div className="font-mono font-bold text-[var(--text)] tabular-nums">
                    {formatDecimalRupiah(ord.total_amount)}
                    {Number(ord.balance_due) > 0 ? (
                      <span className="ml-2 text-[var(--danger-fg)]">
                        (Sisa {formatDecimalRupiah(ord.balance_due)})
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {tab === "READY" && Number(ord.balance_due) <= 0 ? (
                    <ActionButton
                      type="button"
                      disabled={busyId === ord.id}
                      onClick={() => void handleHandover(ord)}
                      className="min-h-8 px-3 text-xs"
                    >
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                      {busyId === ord.id ? "..." : "Serahkan & Selesai"}
                    </ActionButton>
                  ) : null}
                  <ActionButton
                    type="button"
                    variant="secondary"
                    disabled={busyId === ord.id}
                    onClick={() => void handleReprint(ord.id)}
                    className="min-h-8 px-2.5 text-xs"
                  >
                    <Printer className="mr-1 h-3.5 w-3.5" /> Struk
                  </ActionButton>
                  <Link
                    href={`/orders/${ord.id}`}
                    className="inline-flex min-h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--primary)]"
                  >
                    Detail →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DetailDrawer>
  );
}
