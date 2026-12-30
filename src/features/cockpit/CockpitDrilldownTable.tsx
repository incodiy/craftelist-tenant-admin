"use client";

import { useQuery } from "@tanstack/react-query";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  CraftSlidingTabs,
  DetailDrawer,
  EmptyState,
  ErrorState,
  MoneyText,
  RowActions,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  fetchCockpitDrilldown,
  type DrilldownCashRow,
  type DrilldownOrderRow,
  type DrilldownPaymentRow,
} from "@/lib/cockpit-api";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  CHANNEL_LABELS,
  ENTRY_KIND_LABELS,
  formatDateId,
  formatRpExact,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PAYMENT_KIND_LABELS,
  VERIFICATION_LABELS,
} from "./cockpit-utils";
import { CashEntryDetailDrawer, PaymentEntryDetailDrawer } from "./CockpitSubDrawers";

export type DrilldownMode = "orders" | "cash_ledger" | "payments";

type OrdRec = DrilldownOrderRow & Record<string, unknown>;
type CashRec = DrilldownCashRow & Record<string, unknown>;
type PayRec = DrilldownPaymentRow & Record<string, unknown>;

export interface CockpitDrilldownTableProps {
  auth: TenantAuthOptions;
  mode: DrilldownMode;
  onModeChange: (m: DrilldownMode) => void;
  outletId?: string;
  dateFrom: string;
  dateTo: string;
  channel?: string | null;
  orderType?: "PRE_ORDER" | "WALK_IN" | null;
  paymentMethodId?: string | null;
  orderStatus?: string | null;
  entryKind?: string | null;
}

export function CockpitDrilldownTable({
  auth,
  mode,
  onModeChange,
  outletId,
  dateFrom,
  dateTo,
  channel,
  orderType,
  paymentMethodId,
  orderStatus,
  entryKind,
}: CockpitDrilldownTableProps) {
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<DrilldownOrderRow | null>(null);
  const [selectedCash, setSelectedCash] = useState<DrilldownCashRow | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<DrilldownPaymentRow | null>(null);

  // Reset pagination to page 1 whenever any cross-filter or mode changes.
  useEffect(() => {
    setPage(1);
  }, [mode, outletId, dateFrom, dateTo, channel, orderType, paymentMethodId, orderStatus, entryKind]);

  const query = useQuery({
    queryKey: [
      "cockpit-drilldown",
      auth.tenantId,
      mode,
      outletId ?? "",
      dateFrom,
      dateTo,
      channel ?? "",
      orderType ?? "",
      paymentMethodId ?? "",
      orderStatus ?? "",
      entryKind ?? "",
      page,
    ],
    queryFn: () =>
      fetchCockpitDrilldown(auth, {
        mode,
        outletId: outletId || undefined,
        preset: "custom",
        dateFrom,
        dateTo,
        channel: channel ?? undefined,
        orderType: orderType ?? undefined,
        paymentMethodId: paymentMethodId ?? undefined,
        orderStatus: orderStatus ?? undefined,
        entryKind: entryKind ?? undefined,
        page,
        perPage: 10,
      }),
    enabled: Boolean(auth.token && auth.tenantId && dateFrom && dateTo),
  });

  const orderColumns: CraftTableProps<OrdRec>["columns"] = [
    {
      key: "order_no",
      label_id: "No. Order",
      label_en: "Order No",
      render: (_v, row) => (
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold text-[var(--text)]">{row.order_no}</p>
          <p className="text-[11px] text-[var(--text-muted)]">{row.outlet_name}</p>
        </div>
      ),
    },
    {
      key: "channel",
      label_id: "Kanal & Tipe",
      label_en: "Channel",
      render: (_v, row) => (
        <div className="text-xs">
          <p className="font-medium text-[var(--text)]">{CHANNEL_LABELS[row.channel] ?? row.channel}</p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {row.order_type === "PRE_ORDER" ? "Pre-Order" : "Walk-In"} · {row.items_count} item
          </p>
        </div>
      ),
    },
    {
      key: "status",
      label_id: "Status & Jadwal",
      label_en: "Status",
      render: (_v, row) => (
        <div className="space-y-1">
          <StatusBadge
            label={ORDER_STATUS_LABELS[row.status] ?? row.status}
            tone={ORDER_STATUS_TONES[row.status] ?? "neutral"}
          />
          {row.pickup_date ? (
            <p className={`text-[10px] ${row.is_overdue ? "font-bold text-[var(--danger-fg)]" : "text-[var(--text-muted)]"}`}>
              Ambil: {formatDateId(row.pickup_date)}{row.is_overdue ? " (Lewat)" : ""}
            </p>
          ) : (
            <p className="text-[10px] text-[var(--text-muted)]">{formatDateId(row.occurred_at)}</p>
          )}
        </div>
      ),
    },
    {
      key: "total_amount",
      label_id: "Total / Dibayar",
      label_en: "Total",
      render: (_v, row) => (
        <div className="text-right font-mono text-xs tabular-nums">
          <MoneyText value={row.total_amount} className="block font-bold text-[var(--text)]" />
          <span className="text-[10px] text-[var(--text-muted)]">
            Dibayar: {formatRpExact(row.paid_amount)}
          </span>
        </div>
      ),
    },
    {
      key: "order_id",
      label_id: "Aksi",
      label_en: "Actions",
      render: (_v, row) => (
        <RowActions onView={() => setSelectedOrder(row)} viewLabel={`Lihat rincian ${row.order_no}`} />
      ),
    },
  ];

  const cashColumns: CraftTableProps<CashRec>["columns"] = [
    {
      key: "occurred_at",
      label_id: "Tanggal & Cabang",
      label_en: "Date",
      render: (_v, row) => (
        <div className="text-xs">
          <p className="font-mono font-semibold text-[var(--text)]">{formatDateId(row.occurred_at)}</p>
          <p className="text-[11px] text-[var(--text-muted)]">{row.outlet_name ?? "Lintas Cabang"}</p>
        </div>
      ),
    },
    {
      key: "entry_kind",
      label_id: "Kategori Kas",
      label_en: "Category",
      render: (_v, row) => (
        <div className="space-y-1 text-xs">
          <p className="font-semibold text-[var(--text)]">
            {ENTRY_KIND_LABELS[row.entry_kind] ?? row.entry_kind}
          </p>
          <StatusBadge
            label={row.allocation === "PRIBADI" ? "Pribadi (Owner)" : "Bisnis"}
            tone={row.allocation === "PRIBADI" ? "warning" : "info"}
          />
        </div>
      ),
    },
    {
      key: "notes",
      label_id: "Catatan",
      label_en: "Notes",
      render: (v) => (
        <span className="line-clamp-2 max-w-md text-xs text-[var(--text-muted)]">
          {String(v ?? "—")}
        </span>
      ),
    },
    {
      key: "amount",
      label_id: "Nominal",
      label_en: "Amount",
      render: (_v, row) => (
        <span
          className={`block text-right font-mono text-xs font-bold tabular-nums ${
            row.direction === "IN" ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"
          }`}
        >
          {row.direction === "IN" ? "+" : "−"} {formatRpExact(row.amount)}
        </span>
      ),
    },
  ];

  const payColumns: CraftTableProps<PayRec>["columns"] = [
    {
      key: "order_no",
      label_id: "Order & Cabang",
      label_en: "Order",
      render: (_v, row) => (
        <div className="text-xs">
          <p className="font-mono font-bold text-[var(--text)]">{row.order_no}</p>
          <p className="text-[11px] text-[var(--text-muted)]">{row.outlet_name}</p>
        </div>
      ),
    },
    {
      key: "payment_method_name",
      label_id: "Metode & Jenis",
      label_en: "Method",
      render: (_v, row) => (
        <div className="text-xs">
          <p className="font-semibold text-[var(--text)]">{row.payment_method_name}</p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {PAYMENT_KIND_LABELS[row.payment_kind] ?? row.payment_kind}
          </p>
        </div>
      ),
    },
    {
      key: "verification_status",
      label_id: "Verifikasi",
      label_en: "Verification",
      render: (_v, row) => (
        <StatusBadge
          label={VERIFICATION_LABELS[row.verification_status] ?? row.verification_status}
          tone={
            row.verification_status === "PENDING_MANUAL"
              ? "warning"
              : row.verification_status === "REJECTED"
                ? "danger"
                : "success"
          }
        />
      ),
    },
    {
      key: "amount",
      label_id: "Nominal & Tanggal",
      label_en: "Amount",
      render: (_v, row) => (
        <div className="text-right font-mono text-xs tabular-nums">
          <MoneyText value={row.amount} className="block font-bold text-[var(--text)]" />
          <span className="text-[10px] text-[var(--text-muted)]">{formatDateId(row.paid_at)}</span>
        </div>
      ),
    },
  ];

  const payload = query.data?.data;
  const totalMeta = query.data?.meta?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalMeta / 10));

  return (
    <div id="cockpit-drilldown-table">
    <SurfaceCard className="min-w-0 space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">
            Tabel Rincian Tersinkron Grafik
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Otomatis mengikuti rentang {formatDateId(dateFrom)} – {formatDateId(dateTo)} dan filter klik dari grafik di atas ({totalMeta} baris).
          </p>
        </div>
        <CraftSlidingTabs
          ariaLabel="Mode Tabel Rincian"
          activeId={mode}
          onChange={(v) => {
            setPage(1);
            onModeChange(v as DrilldownMode);
          }}
          tabs={[
            { id: "orders", label: "Transaksi Order" },
            { id: "cash_ledger", label: "Buku Kas" },
            { id: "payments", label: "Pembayaran" },
          ]}
        />
      </div>

      {query.isLoading ? (
        <SkeletonBlock className="h-44 w-full" />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      ) : !payload ? null : mode === "orders" ? (
        payload.orders.length === 0 ? (
          <EmptyState
            title="Tidak ada order pada filter aktif"
            description="Perluas rentang tanggal atau hapus filter klik dari grafik."
          />
        ) : (
          <CraftTable<OrdRec>
            tableId="cockpit-drilldown-orders"
            tier="enterprise"
            language="id"
            data={payload.orders as OrdRec[]}
            columns={orderColumns}
            enableAuditDrawer={false}
          />
        )
      ) : mode === "cash_ledger" ? (
        payload.cash_entries.length === 0 ? (
          <EmptyState
            title="Tidak ada catatan kas pada filter aktif"
            description="Coba ubah kategori kas atau perluas rentang tanggal."
          />
        ) : (
          <CraftTable<CashRec>
            tableId="cockpit-drilldown-cash"
            tier="enterprise"
            language="id"
            data={payload.cash_entries as CashRec[]}
            columns={cashColumns}
            enableAuditDrawer={false}
            actions={(row) => (
              <RowActions onView={() => setSelectedCash(row)} viewLabel="Lihat rincian kas" />
            )}
          />
        )
      ) : payload.payments.length === 0 ? (
        <EmptyState
          title="Tidak ada pembayaran pada filter aktif"
          description="Coba pilih metode bayar lain atau perluas rentang tanggal."
        />
      ) : (
        <CraftTable<PayRec>
          tableId="cockpit-drilldown-payments"
          tier="enterprise"
          language="id"
          data={payload.payments as PayRec[]}
          columns={payColumns}
          enableAuditDrawer={false}
          actions={(row) => (
            <RowActions onView={() => setSelectedPayment(row)} viewLabel={`Lihat pembayaran ${row.order_no}`} />
          )}
        />
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-3 text-xs">
          <span className="text-[var(--text-muted)]">
            Halaman {page} dari {totalPages} ({totalMeta} baris)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[var(--border)] px-3 py-1 font-semibold disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-[var(--border)] px-3 py-1 font-semibold disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      ) : null}

      <DetailDrawer
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Rincian ${selectedOrder.order_no}` : "Rincian Order"}
        subtitle={selectedOrder ? `${selectedOrder.outlet_name} · ${CHANNEL_LABELS[selectedOrder.channel] ?? selectedOrder.channel}` : undefined}
        maxWidthClass="max-w-lg"
        footer={
          selectedOrder ? (
            <Link
              href={`/orders?status=${encodeURIComponent(selectedOrder.status)}`}
              className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)]"
            >
              Buka di Halaman Pesanan →
            </Link>
          ) : null
        }
      >
        {selectedOrder ? (
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-3">
              <dt className="text-[var(--text-muted)]">Status</dt>
              <dd className="mt-1">
                <StatusBadge
                  label={ORDER_STATUS_LABELS[selectedOrder.status] ?? selectedOrder.status}
                  tone={ORDER_STATUS_TONES[selectedOrder.status] ?? "neutral"}
                />
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-3">
              <dt className="text-[var(--text-muted)]">Tipe &amp; Jumlah Item</dt>
              <dd className="mt-1 font-semibold text-[var(--text)]">
                {selectedOrder.order_type === "PRE_ORDER" ? "Pre-Order" : "Walk-In"} ({selectedOrder.items_count} item)
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-3">
              <dt className="text-[var(--text-muted)]">Total Tagihan</dt>
              <dd className="mt-1 font-mono text-sm font-bold text-[var(--text)]">
                {formatRpExact(selectedOrder.total_amount)}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-3">
              <dt className="text-[var(--text-muted)]">Sudah Dibayar</dt>
              <dd className="mt-1 font-mono text-sm font-bold text-[var(--success-fg)]">
                {formatRpExact(selectedOrder.paid_amount)}
              </dd>
            </div>
            {Number(selectedOrder.discount_amount) > 0 ? (
              <div className="col-span-2 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-bg)]/40 p-3">
                <dt className="text-[var(--warning-fg)]">Diskon Nota</dt>
                <dd className="mt-0.5 font-mono font-bold text-[var(--warning-fg)]">
                  − {formatRpExact(selectedOrder.discount_amount)}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </DetailDrawer>
      <CashEntryDetailDrawer entry={selectedCash} onClose={() => setSelectedCash(null)} />
      <PaymentEntryDetailDrawer payment={selectedPayment} onClose={() => setSelectedPayment(null)} />
    </SurfaceCard>
    </div>
  );
}
