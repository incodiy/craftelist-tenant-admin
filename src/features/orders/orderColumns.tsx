"use client";

import Link from "next/link";
import {
  AlertTriangle,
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
import type { PosPaymentMethodOption } from "@/lib/pos-api";
import { parseDecimalToScaled } from "../pos/pos-utils";

export type OrderTableRow = OrderRecord & Record<string, unknown>;

export const TERMINAL_ORDER_STATUSES = ["VOIDED", "REFUNDED", "EXPIRED"];
export const GATEWAY_AUTO_CHANNELS = ["DYNAMIC_QRIS", "VIRTUAL_ACCOUNT", "EWALLET"];

export const ORDER_TYPE_LABELS: Record<string, string> = {
  WALK_IN: "Walk-In",
  PRE_ORDER: "Pre-Order",
};

export const FULFILLMENT_LABELS: Record<string, string> = {
  PICKUP: "Ambil di Toko",
  DELIVERY: "Antar / Kurir",
};

export const CHANNEL_LABELS: Record<string, string> = {
  WEB_POS: "Web POS",
  DESKTOP_POS: "Desktop POS",
  MOBILE_POS: "Mobile POS",
  STOREFRONT_WEB: "Toko Online",
  CUSTOMER_APP: "Aplikasi Pelanggan",
};

export const PAYMENT_KIND_LABELS: Record<string, string> = {
  FULL: "Pembayaran Penuh",
  DEPOSIT_DP: "Uang Muka (DP)",
  BALANCE_SETTLEMENT: "Pelunasan",
  REFUND: "Pengembalian Dana",
  DP_FORFEIT: "DP Hangus",
};

export const VERIFICATION_META: Record<string, { label: string; tone: StatusTone }> = {
  AUTO_VERIFIED: { label: "Otomatis Terverifikasi", tone: "success" },
  VERIFIED: { label: "Terverifikasi", tone: "success" },
  PENDING_MANUAL: { label: "Menunggu Verifikasi", tone: "warning" },
  REJECTED: { label: "Ditolak", tone: "danger" },
};

export const VOID_REASON_LABELS: Record<string, string> = {
  INPUT_ERROR_UNHANDLED: "Salah input kasir (belum diserahkan)",
  DAMAGED_FOOD_RETURN: "Retur produk rusak / cacat",
  CUSTOMER_CANCEL_PO: "Pelanggan membatalkan Pre-Order",
};

export const PRODUCTION_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  PLANNED: { label: "Direncanakan", tone: "neutral" },
  IN_PROGRESS: { label: "Diproses", tone: "info" },
  COMPLETED: { label: "Selesai", tone: "success" },
  FAILED_WRITTEN_OFF: { label: "Gagal / Waste", tone: "danger" },
  CANCELLED: { label: "Dibatalkan", tone: "neutral" },
};

export const DELIVERY_STATUS_FULL_LABELS: Record<string, string> = {
  NOT_REQUIRED: "Ambil di Toko",
  PENDING_DISPATCH: "Menunggu Kurir",
  OUT_FOR_DELIVERY: "Dalam Pengiriman",
  DELIVERED: "Terkirim",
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

/** Fail-closed RBAC helper for Orders UI (`P0-2`): empty/unknown role gets NO elevated privileges. */
export function getOrderRoleFlags(role: string | null | undefined, isSuperadmin = false) {
  const r = (role ?? "").trim().toUpperCase();
  const isOwnerOrAdmin = isSuperadmin || r === "OWNER" || r === "ADMIN_OUTLET";
  const canVerifyOrSettle = isOwnerOrAdmin || r === "CASHIER";
  const canAdvanceKitchen = isOwnerOrAdmin || r === "KITCHEN_WAREHOUSE" || r === "CASHIER";
  const canVoidOrRefund = isOwnerOrAdmin;
  return { isOwnerOrAdmin, canVerifyOrSettle, canAdvanceKitchen, canVoidOrRefund };
}

/** Filters payment methods allowed for manual/counter entry (`P0-4`, mirrors backend `P0-1`). */
export function filterManualPaymentMethods<T extends Pick<PosPaymentMethodOption, "is_active" | "channel_type">>(
  methods: T[],
): T[] {
  return methods.filter(
    (pm) => pm.is_active && !GATEWAY_AUTO_CHANNELS.includes(pm.channel_type.toUpperCase()),
  );
}

export function formatOrderDateTime(iso: string | null | undefined, timeZone?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: timeZone || "Asia/Jakarta",
    }).format(d);
  } catch {
    return new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short" }).format(d);
  }
}

export function scaledToWholeRupiahString(scaled: bigint): string {
  const abs = scaled < BigInt(0) ? -scaled : scaled;
  const whole = (abs + BigInt(5000)) / BigInt(10000);
  return scaled < BigInt(0) ? `-${whole}` : whole.toString();
}

export function hasPositiveBalance(balanceDue?: string | null): boolean {
  return parseDecimalToScaled(balanceDue) > BigInt(0);
}

export function buildOrderColumns(tenantTz?: string, showOutletName = false) {
  return [
    {
      key: "order_no",
      label_id: "No. Pesanan",
      label_en: "Order No",
      sortable: true,
      render: (_val: unknown, row: OrderTableRow) => (
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/orders/${row.id}`}
              className="font-mono text-xs font-bold text-[var(--primary)] hover:underline"
            >
              {row.order_no}
            </Link>
            {row.queue_label ? (
              <span className="rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text)]">
                {String(row.queue_label)}
              </span>
            ) : null}
            {row.offline_stock_conflict ? (
              <span
                title="Terdeteksi konflik stok saat sinkronisasi POS offline (SP-01)"
                className="inline-flex items-center gap-0.5 rounded bg-[var(--danger-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--danger-fg)]"
              >
                <AlertTriangle className="h-2.5 w-2.5" /> Konflik Stok
              </span>
            ) : null}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {row.customer_name ? String(row.customer_name) : "Pelanggan Umum"}
            {showOutletName && row.outlet_name ? ` · ${String(row.outlet_name)}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "order_type",
      label_id: "Tipe & Kanal",
      label_en: "Type & Channel",
      sortable: true,
      render: (_val: unknown, row: OrderTableRow) => {
        const isPo = row.order_type === "PRE_ORDER";
        return (
          <div className="space-y-0.5">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                isPo
                  ? "bg-[var(--primary)]/12 text-[var(--primary)]"
                  : "bg-[var(--surface-elevated)] text-[var(--text)]"
              }`}
            >
              {humanizeLabel(ORDER_TYPE_LABELS, row.order_type)}
            </span>
            <p className="text-[10px] text-[var(--text-muted)]">
              {humanizeLabel(CHANNEL_LABELS, row.channel)}
            </p>
          </div>
        );
      },
    },
    {
      key: "status",
      label_id: "Status",
      label_en: "Status",
      sortable: true,
      render: (val: unknown) => {
        const key = String(val);
        const meta = ORDER_STATUS_META[key] ?? {
          label: humanizeLabel({}, key),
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
          <div className="font-mono text-[var(--text)] tabular-nums">
            {row.serving_at
              ? formatOrderDateTime(String(row.serving_at), tenantTz)
              : row.pickup_date
                ? String(row.pickup_date)
                : formatOrderDateTime(row.created_at, tenantTz)}
          </div>
          {row.production_start_date ? (
            <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
              Mulai: {String(row.production_start_date)}
            </p>
          ) : null}
          {row.courier_name ? (
            <p className="text-[10px] font-semibold text-[var(--primary)]">
              Kurir: {String(row.courier_name)}
            </p>
          ) : row.fulfillment_type === "DELIVERY" ? (
            <p className="text-[10px] text-[var(--text-muted)]">Antar / Kurir</p>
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
      render: (_val: unknown, row: OrderTableRow) => {
        const isTerminal = TERMINAL_ORDER_STATUSES.includes(row.status);
        const bal = parseDecimalToScaled(row.balance_due);
        return (
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              !isTerminal && bal > BigInt(0) ? "text-[var(--warning-fg)]" : "text-[var(--text-muted)]"
            }`}
          >
            {isTerminal ? "—" : bal > BigInt(0) ? formatIdr(String(row.balance_due ?? "0")) : "Lunas"}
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
  isSuperadmin,
  onNavigate,
  onViewProof,
  onReviewVerify,
  onAdvance,
  onSettle,
  onVoid,
}: {
  row: OrderTableRow;
  busy: boolean;
  activeRole: string | null;
  isSuperadmin?: boolean;
  onNavigate: (id: string) => void;
  onViewProof: (order: OrderRecord) => void;
  onReviewVerify: (order: OrderRecord) => void;
  onAdvance: (id: string, target: "IN_PRODUCTION" | "READY" | "COMPLETED") => void;
  onSettle: (row: OrderRecord) => void;
  onVoid: (row: OrderRecord) => void;
}) {
  const isTerminal = TERMINAL_ORDER_STATUSES.includes(row.status);
  const { canVerifyOrSettle, canAdvanceKitchen, canVoidOrRefund } = getOrderRoleFlags(
    activeRole,
    isSuperadmin,
  );
  const balancePositive = hasPositiveBalance(row.balance_due);

  const primaryBtn =
    row.status === "AWAITING_VERIFICATION" && canVerifyOrSettle ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => onReviewVerify(row)}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--success)] px-2.5 text-[11px] font-semibold text-[var(--success-fg)] transition hover:opacity-90 disabled:opacity-50"
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        Review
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
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--info)] px-2.5 text-[11px] font-semibold text-[var(--info-fg)] transition hover:opacity-90 disabled:opacity-50"
      >
        <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Siap
      </button>
    ) : row.status === "READY" && canVerifyOrSettle ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => (balancePositive ? onSettle(row) : onAdvance(row.id, "COMPLETED"))}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--success)] px-2.5 text-[11px] font-semibold text-[var(--success-fg)] transition hover:opacity-90 disabled:opacity-50"
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        {balancePositive ? "Lunasi" : "Serahkan"}
      </button>
    ) : row.status === "PENDING_PAYMENT" && canVerifyOrSettle && balancePositive ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => onSettle(row)}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--primary)]/50 bg-[var(--primary)]/10 px-2.5 text-[11px] font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)]/20 disabled:opacity-50"
      >
        Bayar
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
            label: "Tolak / Review Bukti",
            icon: <XCircle className="h-3.5 w-3.5" />,
            danger: true,
            disabled: busy,
            onSelect: () => onReviewVerify(row),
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
      viewLabel="Lihat & kelola detail pesanan"
      overflowItems={overflow}
    />
  );
}
