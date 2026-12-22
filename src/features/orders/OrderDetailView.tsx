"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { getOrderDetail, type OrderRecord } from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";

function rp(val?: string | null): string {
  return `Rp ${Math.round(Number(val ?? 0)).toLocaleString("id-ID")}`;
}

export function OrderDetailView({ orderId }: { orderId: string }) {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !tenantId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getOrderDetail({ token, tenantId }, orderId);
      setOrder(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat detail pesanan.");
    } finally {
      setLoading(false);
    }
  }, [token, tenantId, orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <SkeletonBlock className="h-48 w-full" />;
  if (error || !order) {
    return <ErrorState message={error ?? "Pesanan tidak ditemukan."} onRetry={() => void load()} />;
  }

  return (
    <div className="space-y-4">
      <Link href="/orders" className="text-xs font-semibold text-[var(--primary)] underline">
        ← Kembali ke Pesanan &amp; PO
      </Link>
      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-mono text-xl font-bold">{order.order_no}</h1>
          <StatusBadge label={order.status} tone="info" />
        </div>
        <div className="grid gap-2 text-xs sm:grid-cols-4 font-mono tabular-nums">
          <div>Total: {rp(order.total_amount)}</div>
          <div>Dibayar: {rp(order.paid_amount)}</div>
          <div>Sisa: {rp(order.balance_due)}</div>
          <div>Titipan DP: {rp(order.deposit_liability_amount)}</div>
        </div>
      </SurfaceCard>
      <SurfaceCard className="space-y-2">
        <h2 className="text-sm font-bold">Item Pesanan</h2>
        {(order.items ?? []).map((it) => (
          <div
            key={it.id}
            className="flex justify-between border-b border-[var(--border)] py-2 text-xs"
          >
            <div>
              <div className="font-semibold">
                {it.name_snapshot} ({it.sku_snapshot}) × {Number(it.qty)}
              </div>
              {it.notes ? (
                <div className="text-[var(--text-muted)]">Catatan: {it.notes}</div>
              ) : null}
            </div>
            <div className="font-mono tabular-nums">{rp(it.line_total)}</div>
          </div>
        ))}
      </SurfaceCard>
      <SurfaceCard className="space-y-2">
        <h2 className="text-sm font-bold">Riwayat Pembayaran</h2>
        {(order.payments ?? []).map((p) => (
          <div
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] py-2 text-xs"
          >
            <span>
              {p.payment_kind} · <StatusBadge label={p.verification_status} tone="neutral" />
            </span>
            <span className="font-mono tabular-nums">{rp(p.amount)}</span>
          </div>
        ))}
      </SurfaceCard>
    </div>
  );
}
