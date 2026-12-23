"use client";

import Link from "next/link";
import {
  Check,
  Flame,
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

export function formatRp(val?: string | null): string {
  return `Rp ${Math.round(Number(val ?? 0)).toLocaleString("id-ID")}`;
}

export function buildOrderColumns() {
  return [
    {
      key: "order_no",
      label_id: "No. Pesanan",
      label_en: "Order No",
      sortable: true,
      render: (_val: unknown, row: OrderTableRow) => (
        <Link
          href={`/orders/${row.id}`}
          className="font-mono text-xs font-bold text-[var(--primary)] hover:underline"
        >
          {row.order_no}
        </Link>
      ),
    },
    {
      key: "order_type",
      label_id: "Tipe",
      label_en: "Type",
      sortable: true,
      filterType: "select" as const,
      render: (val: unknown) => (
        <span className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text)]">
          {String(val)}
        </span>
      ),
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
      label_id: "Jadwal Ambil",
      label_en: "Pickup Date",
      sortable: true,
      render: (val: unknown) => (
        <span className="text-xs text-[var(--text-muted)] tabular-nums">
          {val ? String(val) : "Hari ini"}
        </span>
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
          {formatRp(String(val ?? 0))}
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
        const num = Number(val ?? 0);
        return (
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              num > 0 ? "text-[var(--warning-fg)]" : "text-[var(--text-muted)]"
            }`}
          >
            {num > 0 ? formatRp(String(num)) : "Lunas"}
          </span>
        );
      },
    },
  ];
}

export function OrderRowActions({
  row,
  busy,
  onNavigate,
  onVerify,
  onAdvance,
  onSettle,
  onVoid,
}: {
  row: OrderTableRow;
  busy: boolean;
  onNavigate: (id: string) => void;
  onVerify: (id: string, decision: "APPROVE" | "REJECT") => void;
  onAdvance: (id: string, target: "IN_PRODUCTION" | "READY" | "COMPLETED") => void;
  onSettle: (row: OrderRecord) => void;
  onVoid: (row: OrderRecord) => void;
}) {
  const isTerminal = TERMINAL_ORDER_STATUSES.includes(row.status);
  const primaryBtn =
    row.status === "AWAITING_VERIFICATION" ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => onVerify(row.id, "APPROVE")}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--success)] px-2.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        Setujui
      </button>
    ) : row.status === "CONFIRMED" ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => onAdvance(row.id, "IN_PRODUCTION")}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-semibold text-[var(--primary-fg)] transition hover:bg-[var(--primary-hover)] disabled:opacity-50"
      >
        <Flame className="h-3.5 w-3.5" aria-hidden="true" />
        Produksi
      </button>
    ) : row.status === "IN_PRODUCTION" ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => onAdvance(row.id, "READY")}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--info)] px-2.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
      >
        <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Siap
      </button>
    ) : row.status === "READY" ? (
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          Number(row.balance_due) > 0 ? onSettle(row) : onAdvance(row.id, "COMPLETED")
        }
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--success)] px-2.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        {Number(row.balance_due) > 0 ? "Lunasi" : "Serahkan"}
      </button>
    ) : undefined;

  const overflow = [
    ...(row.status === "AWAITING_VERIFICATION"
      ? [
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
    ...(!isTerminal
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
      editLabel="Edit & kelola pesanan"
      editDisabled={isTerminal}
      editDisabledReason="Pesanan sudah dibatalkan/refund/kedaluwarsa"
      overflowItems={overflow}
    />
  );
}
