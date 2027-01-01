"use client";

import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  ActionButton,
  Building2,
  DetailDrawer,
  EmptyState,
  ErrorState,
  formatIdr,
  ItemThumbnail,
  MapPin,
  Phone,
  SkeletonBlock,
  StatusBadge,
  User,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getPurchaseDetail } from "@/lib/f4-api";
import {
  formatCleanNumber,
  formatCostOrLocked,
  formatHumanDateTime,
  formatQty,
  getDueCountdown,
  ITEM_TYPE_LABEL,
  PAY_STATUS_META,
} from "./inventory-labels";

interface PurchaseDetailDrawerProps {
  auth: TenantAuthOptions;
  purchaseId: string | null;
  focusSection?: "detail" | "history";
  todayIso?: string;
  onClose: () => void;
  onPayNow?: (poId: string, balanceDue: string) => void;
  onJumpToLots?: () => void;
}

export function PurchaseDetailDrawer({
  auth,
  purchaseId,
  focusSection = "detail",
  todayIso,
  onClose,
  onPayNow,
  onJumpToLots,
}: PurchaseDetailDrawerProps) {
  const historyRef = useRef<HTMLElement>(null);
  const detailQ = useQuery({
    queryKey: ["tenant", "purchase-detail", auth.tenantId, purchaseId],
    queryFn: () => getPurchaseDetail(auth, purchaseId!),
    enabled: Boolean(auth.token && auth.tenantId && purchaseId),
  });

  const d = detailQ.data?.data;

  useEffect(() => {
    if (purchaseId && d && focusSection === "history") {
      requestAnimationFrame(() => {
        historyRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  }, [purchaseId, d, focusSection]);
  const payMeta = d ? PAY_STATUS_META[d.payment_status] ?? { label: d.payment_status, tone: "neutral" as const } : null;
  const due = d ? getDueCountdown(d.due_date, d.payment_status, todayIso) : null;

  return (
    <DetailDrawer
      open={Boolean(purchaseId)}
      onClose={onClose}
      title={d ? `Detail Pembelian ${d.po_number}` : "Detail Pembelian"}
      subtitle={d ? `${d.outlet_name} · Tanggal beli ${d.purchase_date}` : "Memuat informasi lengkap pembelian..."}
      badge={payMeta ? <StatusBadge label={payMeta.label} tone={payMeta.tone} dot /> : null}
      maxWidthClass="max-w-3xl"
      footer={
        <>
          {onJumpToLots ? (
            <ActionButton type="button" variant="secondary" onClick={() => { onClose(); onJumpToLots(); }}>
              Lihat di Lot FEFO
            </ActionButton>
          ) : null}
          {d && onPayNow && d.payment_status !== "LUNAS" && d.cost_visible && d.balance_due ? (
            <ActionButton type="button" onClick={() => onPayNow(d.id, d.balance_due ?? "0")}>
              Bayar / Cicil Sisa ({formatIdr(d.balance_due)})
            </ActionButton>
          ) : null}
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
        </>
      }
    >
      {detailQ.isLoading ? (
        <div className="space-y-3">
          <SkeletonBlock className="h-24 w-full" />
          <SkeletonBlock className="h-44 w-full" />
        </div>
      ) : null}

      {detailQ.isError ? (
        <ErrorState message={detailQ.error.message} onRetry={() => void detailQ.refetch()} />
      ) : null}

      {d ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">Total Tagihan</p>
              <p className="mt-1 font-mono text-base font-bold text-[var(--text)] tabular-nums">
                {formatCostOrLocked(d.total_amount, d.cost_visible, formatIdr)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">Sudah Dibayar</p>
              <p className="mt-1 font-mono text-base font-bold text-[var(--success-fg)] tabular-nums">
                {formatCostOrLocked(d.paid_amount, d.cost_visible, formatIdr)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">Sisa Hutang</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-mono text-base font-bold text-[var(--text)] tabular-nums">
                  {formatCostOrLocked(d.balance_due, d.cost_visible, formatIdr)}
                </span>
                {due ? <StatusBadge label={due.label} tone={due.tone} /> : null}
              </div>
            </div>
          </div>

          {d.notes ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 px-3.5 py-2.5 text-xs">
              <p className="font-semibold text-[var(--text)]">Catatan Pembelian</p>
              <p className="mt-0.5 text-[var(--text-muted)]">{d.notes}</p>
            </div>
          ) : null}

          <section className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[var(--primary)]" />
                <h3 className="text-sm font-bold text-[var(--text)]">Informasi Supplier</h3>
              </div>
              <Link href="/masters" className="text-xs font-semibold text-[var(--primary)] hover:underline">
                Kelola Master →
              </Link>
            </div>
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <p className="font-bold text-[var(--text)]">{d.supplier.name}</p>
                <p className="font-mono text-[11px] text-[var(--text-muted)]">
                  Kode: {d.supplier.code} · Termin standar: {d.supplier.default_payment_terms_days} hari
                </p>
              </div>
              <div className="space-y-1 text-[var(--text-muted)]">
                <p className="flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span>PIC: {d.supplier.contact_name || "Belum diisi"}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-mono tabular-nums">{d.supplier.phone || "Belum diisi"}</span>
                </p>
                <p className="flex items-start gap-1.5">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{d.supplier.address || "Alamat belum dilengkapi di Master Data"}</span>
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-bold text-[var(--text)]">
              Rincian Produk &amp; Bahan Dibeli ({d.items.length} item)
            </h3>
            <div className="space-y-2.5">
              {d.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3"
                >
                  <ItemThumbnail
                    src={item.image_url}
                    alt={item.item_name}
                    itemType={item.item_type}
                    size="md"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--text)]">{item.item_name}</p>
                      <span className="rounded-md bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                        {item.sku_code}
                      </span>
                      <StatusBadge
                        label={ITEM_TYPE_LABEL[item.item_type] ?? item.item_type}
                        tone="neutral"
                      />
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Diterima:{" "}
                      <span className="font-mono font-semibold text-[var(--text)] tabular-nums">
                        {formatQty(item.qty_base_received, item.base_unit_code)}
                      </span>{" "}
                      ({formatCleanNumber(item.qty_purchased)} {item.purchase_unit_code ?? "kemasan"}) ·{" "}
                      Lot: <span className="font-mono text-[var(--primary)]">{item.lot_code}</span>
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Simpan di <strong className="text-[var(--text)]">{item.storage_location_name}</strong> ({item.warehouse_name})
                      {item.expiry_date ? ` · Kedaluwarsa: ${item.expiry_date}` : " · Tanpa kedaluwarsa"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-bold text-[var(--text)] tabular-nums">
                      {formatCostOrLocked(item.actual_total_cost, d.cost_visible, formatIdr)}
                    </p>
                    {d.cost_visible && item.actual_unit_cost !== null ? (
                      <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {formatIdr(item.actual_unit_cost)} / {item.base_unit_code}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section
            ref={historyRef}
            className={`space-y-2.5 rounded-2xl p-3 transition ${
              focusSection === "history"
                ? "border border-[var(--primary)]/50 bg-[var(--primary)]/5"
                : "border border-transparent"
            }`}
          >
            <h3 className="text-sm font-bold text-[var(--text)]">
              Riwayat Pembayaran &amp; Log Transaksi ({d.payments.length})
            </h3>
            {!d.cost_visible ? (
              <p className="text-xs text-[var(--text-muted)]">
                Nominal pembayaran dikunci untuk peran akun Anda (RBAC: <code>inventory.view_costs</code>).
              </p>
            ) : d.payments.length === 0 ? (
              <EmptyState
                title="Belum ada pembayaran tercatat"
                description="Pembayaran awal atau cicilan akan muncul di sini."
              />
            ) : (
              <div className="space-y-2">
                {d.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text)]">{p.payment_method_name}</p>
                      <p className="text-[var(--text-muted)]">
                        {formatHumanDateTime(p.paid_at)}
                        {p.notes ? ` · ${p.notes}` : ""}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-[var(--success-fg)] tabular-nums">
                      {formatIdr(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </DetailDrawer>
  );
}
