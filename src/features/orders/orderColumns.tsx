"use client";

import Link from "next/link";
import {
  Check,
  Flame,
  formatIdr,
  PackageCheck,
  RowActions,
  ShieldAlert,
  StatusBadge,
  XCircle,
  type StatusTone,
} from "@craftelist/ui/primitives";
import type { OrderRecord } from "@/lib/f5-api";

export type OrderTableRow = OrderRecord & Record<string, unknown>;

export const TERMINAL_ORDER_STATUSES = ["VOIDED", "REFUNDED", "EXPIRED"];

export const ORDER_TYPE_LABELS: Record<string, string> = {
  WALK_IN: "Walk-In",
  PRE_ORDER: "Pre-Order",
};

export const FULFILLMENT_LABELS: Record<string, string> = {
  PICKUP: "Ambil di Toko",
  DELIVERY: "Antar / Kurir",
  DINE_IN: "Makan di Tempat",
};

export const CHANNEL_LABELS: Record<string, string> = {
  POS: "POS Kasir",
  POS_WEB: "Web POS",
  POS_DESKTOP: "Desktop POS",
  STOREFRONT_WEB: "Toko Online",
  CUSTOMER_APP: "Aplikasi Pelanggan",
  ADMIN_MANUAL: "Input Manual",
};

export const PAYMENT_KIND_LABELS: Record<string, string> = {
  FULL_PAYMENT: "Pembayaran Penuh",
  DEPOSIT_DP: "Uang Muka (DP)",
  DP: "Uang Muka (DP)",
  BALANCE_SETTLEMENT: "Pelunasan",
  REFUND: "Pengembalian Dana",
};

export const VERIFICATION_META: Record<string, { label: string; tone: StatusTone }> = {
  AUTO_VERIFIED: { label: "Otomatis Terverifikasi", tone: "success" },
  APPROVED: { label: "Disetujui", tone: "success" },
  PENDING_MANUAL: { label: "Menunggu Verifikasi", tone: "warning" },
  REJECTED: { label: "Ditolak", tone: "danger" },
};

export function humanizeLabel(map: Record<string, string>, raw?: string | null): string {
  if (!raw) return "-";
  if (map[raw]) return map[raw];
  return raw
    .toLowerCase()
    .split("_")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

export const ORDER_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  PENDING_PAYMENT: { label: "Menunggu Bayar", tone: "warning" },
  AWAITING_VERIFICATION: { label: "Menunggu Verifikasi", tone: "warning" },
  CONFIRMED: { label: "Dikonfirmasi", tone: "info" },
  IN_PRODUCTION: { label: "Produksi", tone: "info" },
  READY: { label: "Siap Ambil", tone: "success" },
  COMPLETED: { label: "Selesai", tone: "success" },
  VOIDED: { label: "Dibatalkan", tone: "danger" },
  REFUNDED: { label: "Refund", tone: "danger" },
  EXPIRED: { label: "Kedaluwarsa", tone: "neutral" },
};

export const formatRp = formatIdr;

export function getOrderRoleFlags(role: string | null) {
  const r = (role ?? "").toUpperCase();
  const isOwnerOrAdmin = !r || r === "OWNER" || r === "ADMIN_OUTLET";
  const canVerifyOrSettle = isOwnerOrAdmin || r === "CASHIER";
  const canAdvanceKitchen = isOwnerOrAdmin || r === "KITCHEN_WAREHOUSE" || r === "CASHIER";
  const canVoidOrRefund = isOwnerOrAdmin;
  return { isOwnerOrAdmin, canVerifyOrSettle, canAdvanceKitchen, canVoidOrRefund };
}

export function buildOrderColumns() {
  return [
    {
      key: "order_no",
      label_id: "No. Pesanan",
      label_en: "Order No",
      sortable: true,
      render: (_val: unknown, row: OrderTableRow) => (
        <div className="space-y-0.5">
          <Link
            href={`/orders/${row.id}`}
            className="font-mono text-xs font-bold text-[var(--primary)] hover:underline"
          >
            {row.order_no}
          </Link>
          {row.customer_name ? (
            <p className="text-[11px] text-[var(--text-muted)]">{String(row.customer_name)}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "order_type",
      label_id: "Tipe",
      label_en: "Type",
      sortable: true,
      filterType: "select" as const,
      render: (val: unknown) => {
        const key = String(val ?? "");
        const isPo = key === "PRE_ORDER";
        return (
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
              isPo
                ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                : "bg-[var(--surface-elevated)] text-[var(--text)]"
            }`}
          >
            {humanizeLabel(ORDER_TYPE_LABELS, key)}
          </span>
        );
      },
    },
    {
      key: "status",
      label_id: "Status",
      label_en: "Status",
      sortable: true,
      filterType: "select" as const,
      render: (val: unknown) => {
        const key = String(val);
        const meta = ORDER_STATUS_META[key] ?? {
          label: key.replaceAll("_", " "),
          tone: "neutral" as StatusTone,
        };
        return <StatusBadge label={meta.label} tone={meta.tone} dot />;
      },
    },
    {
      key: "pickup_date",
      label_id: "Jadwal & Kurir",
      label_en: "Schedule & Courier",
      sortable: true,
      render: (_val: unknown, row: OrderTableRow) => (
        <div className="space-y-0.5 text-xs">
          <div className="text-[var(--text)] tabular-nums">
            {row.serving_at
              ? new Date(String(row.serving_at)).toLocaleString("id-ID", {
                  dateStyle: "short",
                  timeStyle: "short",
                })
              : row.pickup_date
                ? String(row.pickup_date)
                : "Hari ini"}
          </div>
          {row.production_start_date ? (
            <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
              Start: {String(row.production_start_date)}
            </p>
          ) : null}
          {row.courier_name ? (
            <p className="text-[10px] font-semibold text-[var(--primary)]">
              Kurir: {String(row.courier_name)}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "total_amount",
      label_id: "Total",
      label_en: "Total",
      sortable: true,
      align: "right" as const,
      render: (val: unknown) => (
        <span className="font-mono text-xs font-bold text-[var(--text)] tabular-nums">
          {formatIdr(String(val ?? "0"))}
        </span>
      ),
    },
    {
      key: "balance_due",
      label_id: "Sisa Piutang",
      label_en: "Balance Due",
      sortable: true,
      align: "right" as const,
      render: (val: unknown) => {
        const raw = String(val ?? "0");
        const num = Number(raw);
        return (
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              num > 0 ? "text-[var(--warning-fg)]" : "text-[var(--text-muted)]"
            }`}
          >
            {num > 0 ? formatIdr(raw) : "Lunas"}
          </span>
        );
      },
    },
  ];
}

export function OrderRowActions({
  row,
  busy,
  activeRole,
  onNavigate,
  onViewProof,
  onVerify,
  onAdvance,
  onSettle,
  onVoid,
}: {
  row: OrderTableRow;
  busy: boolean;
  activeRole: string | null;
  onNavigate: (id: string) => void;
  onViewProof: (order: OrderRecord) => void;
  onVerify: (id: string, decision: "APPROVE" | "REJECT") => void;
  onAdvance: (id: string, target: "IN_PRODUCTION" | "READY" | "COMPLETED") => void;
  onSettle: (row: OrderRecord) => void;
  onVoid: (row: OrderRecord) => void;
}) {
  const isTerminal = TERMINAL_ORDER_STATUSES.includes(row.status);
  const { canVerifyOrSettle, canAdvanceKitchen, canVoidOrRefund } = getOrderRoleFlags(activeRole);
  const balancePositive = Number(row.balance_due ?? 0) > 0;

  const primaryBtn =
    row.status === "AWAITING_VERIFICATION" && canVerifyOrSettle ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => onVerify(row.id, "APPROVE")}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--success)] px-2.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        Setujui
      </button>
    ) : row.status === "CONFIRMED" && canAdvanceKitchen ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => onAdvance(row.id, "IN_PRODUCTION")}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-semibold text-[var(--primary-fg)] transition hover:bg-[var(--primary-hover)] disabled:opacity-50"
      >
        <Flame className="h-3.5 w-3.5" aria-hidden="true" />
        Produksi
      </button>
    ) : row.status === "IN_PRODUCTION" && canAdvanceKitchen ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => onAdvance(row.id, "READY")}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--info)] px-2.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
      >
        <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Siap
      </button>
    ) : row.status === "READY" && canVerifyOrSettle ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => (balancePositive ? onSettle(row) : onAdvance(row.id, "COMPLETED"))}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--success)] px-2.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        {balancePositive ? "Lunasi" : "Serahkan"}
      </button>
    ) : undefined;

  const overflow = [
    ...(row.status === "AWAITING_VERIFICATION" && canVerifyOrSettle
      ? [
          {
            id: "view-proof",
            label: "Lihat Bukti Bayar",
            disabled: busy,
            onSelect: () => onViewProof(row),
          },
          {
            id: "reject",
            label: "Tolak Bukti Transfer",
            icon: <XCircle className="h-3.5 w-3.5" />,
            danger: true,
            disabled: busy,
            onSelect: () => onVerify(row.id, "REJECT"),
          },
        ]
      : []),
    ...(!isTerminal && canVoidOrRefund
      ? [
          {
            id: "void",
            label: "Void / Refund",
            icon: <ShieldAlert className="h-3.5 w-3.5" />,
            danger: true,
            disabled: busy,
            onSelect: () => onVoid(row),
          },
        ]
      : []),
  ];

  return (
    <RowActions
      primaryAction={primaryBtn}
      onView={() => onNavigate(row.id)}
      viewLabel="Lihat detail pesanan"
      onEdit={() => onNavigate(row.id)}
      editLabel="Kelola pesanan"
      editDisabled={isTerminal}
      editDisabledReason="Pesanan sudah dibatalkan/refund/kedaluwarsa"
      overflowItems={overflow}
    />
  );
}
