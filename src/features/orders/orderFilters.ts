import type { OrderRecord, OrderSummary } from "@/lib/f5-api";
import type { StatusTone } from "@craftelist/ui/primitives";

export type OrderTableRow = OrderRecord & Record<string, unknown>;

export const ORDER_STATUS_META: Record<string, { label: string; label_en: string; tone: StatusTone }> = {
  PENDING_PAYMENT: { label: "Menunggu Bayar", label_en: "Pending Payment", tone: "warning" },
  AWAITING_VERIFICATION: { label: "Menunggu Verifikasi", label_en: "Awaiting Verification", tone: "warning" },
  CONFIRMED: { label: "Dikonfirmasi", label_en: "Confirmed", tone: "info" },
  IN_PRODUCTION: { label: "Produksi", label_en: "In Production", tone: "info" },
  READY: { label: "Siap Ambil", label_en: "Ready", tone: "success" },
  COMPLETED: { label: "Selesai", label_en: "Completed", tone: "success" },
  VOIDED: { label: "Dibatalkan", label_en: "Voided", tone: "danger" },
  REFUNDED: { label: "Refund", label_en: "Refunded", tone: "danger" },
  EXPIRED: { label: "Kedaluwarsa", label_en: "Expired", tone: "neutral" },
};

const ORDER_STATUS_ORDER = Object.keys(ORDER_STATUS_META);

export const ORDER_STATUS_GROUPS = {
  AWAITING: "PENDING_PAYMENT,AWAITING_VERIFICATION",
  PROCESS: "CONFIRMED,IN_PRODUCTION",
  ACTIVE: "CONFIRMED,IN_PRODUCTION,READY",
  READY_DONE: "READY,COMPLETED",
  TERMINAL: "VOIDED,REFUNDED,EXPIRED",
} as const;

export const ORDER_STATUS_FILTER_OPTIONS = [
  { value: "", label: "Semua Status" },
  { value: ORDER_STATUS_GROUPS.AWAITING, label: "Menunggu (Bayar / Verifikasi)" },
  { value: ORDER_STATUS_GROUPS.PROCESS, label: "Dikonfirmasi / Produksi" },
  { value: ORDER_STATUS_GROUPS.ACTIVE, label: "Diproses / Siap (Aktif)" },
  { value: ORDER_STATUS_GROUPS.READY_DONE, label: "Siap / Selesai" },
  { value: ORDER_STATUS_GROUPS.TERMINAL, label: "Void / Refund / Exp" },
  ...ORDER_STATUS_ORDER.map((value) => ({ value, label: ORDER_STATUS_META[value].label })),
];

export interface OrderFilterChip {
  id: string;
  label_id: string;
  label_en: string;
  count: number;
  filterFn?: (row: OrderTableRow) => boolean;
}

function fallbackStatusLabel(raw: string): string {
  return raw
    .toLowerCase()
    .split("_")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

/** Server-authoritative quick filter chips so counts stay accurate across all pages and filters. */
export function buildOrderFilterChipsFromSummary(summary: OrderSummary | null | undefined): OrderFilterChip[] {
  if (!summary || summary.total <= 0) return [];
  const counts: Record<string, number> = {
    PENDING_PAYMENT: summary.pending_payment_count,
    AWAITING_VERIFICATION: summary.awaiting_verification_count,
    CONFIRMED: summary.confirmed_count,
    IN_PRODUCTION: summary.in_prod_count,
    READY: summary.ready_count,
    COMPLETED: summary.completed_count,
    VOIDED: summary.voided_count,
    REFUNDED: summary.refunded_count,
    EXPIRED: summary.expired_count,
  };
  return [
    { id: "__all__", label_id: "Semua", label_en: "All", count: summary.total, filterFn: () => true },
    ...ORDER_STATUS_ORDER.filter((s) => (counts[s] ?? 0) > 0).map((status) => {
      const meta = ORDER_STATUS_META[status];
      return {
        id: status,
        label_id: meta.label,
        label_en: meta.label_en,
        count: counts[status] ?? 0,
        filterFn: () => true,
      };
    }),
  ];
}

/**
 * Builds human-readable quick filter chips from a loaded row array so raw DB enums
 * (e.g. `IN_PRODUCTION`, `AWAITING_VERIFICATION`) never appear in the UI.
 */
export function buildOrderFilterChips(rows: OrderTableRow[]): OrderFilterChip[] {
  if (rows.length === 0) return [];
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = String(row.status ?? "").trim();
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const orderedKeys = [
    ...ORDER_STATUS_ORDER.filter((k) => counts.has(k)),
    ...[...counts.keys()].filter((k) => !ORDER_STATUS_META[k]),
  ];
  return [
    { id: "__all__", label_id: "Semua", label_en: "All", count: rows.length },
    ...orderedKeys.map((status) => {
      const meta = ORDER_STATUS_META[status];
      const fallback = fallbackStatusLabel(status);
      return {
        id: status,
        label_id: meta?.label ?? fallback,
        label_en: meta?.label_en ?? fallback,
        count: counts.get(status) ?? 0,
        filterFn: (row: OrderTableRow) => row.status === status,
      };
    }),
  ];
}
