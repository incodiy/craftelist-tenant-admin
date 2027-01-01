/** Pure UI-free helpers for Utang & Piutang (`Enh-27`). */

export const AGING_BUCKETS = [
  { key: "not_due", label: "Belum Jatuh Tempo", tone: "success" as const },
  { key: "d1_7", label: "Lewat 1–7 Hr", tone: "warning" as const },
  { key: "d8_14", label: "Lewat 8–14 Hr", tone: "warning" as const },
  { key: "d15_30", label: "Lewat 15–30 Hr", tone: "danger" as const },
  { key: "gt_30", label: "Lewat >30 Hr", tone: "danger" as const },
] as const;

export const RECEIVABLE_STATUS_META: Record<
  string,
  { label: string; tone: "neutral" | "success" | "warning" | "danger" }
> = {
  OPEN: { label: "Belum Dibayar", tone: "warning" },
  PARTIAL: { label: "Dibayar Sebagian", tone: "warning" },
  OVERDUE: { label: "Lewat Tempo", tone: "danger" },
  PAID: { label: "Lunas", tone: "success" },
  WRITTEN_OFF: { label: "Dihapusbukukan", tone: "neutral" },
};

export function getAgingBucketLabel(bucket: string): string {
  return AGING_BUCKETS.find((b) => b.key === bucket)?.label ?? bucket;
}

export function getAgingBucketTone(bucket: string): "neutral" | "success" | "warning" | "danger" {
  return AGING_BUCKETS.find((b) => b.key === bucket)?.tone ?? "neutral";
}

export function getReceivableStatusMeta(status: string) {
  return RECEIVABLE_STATUS_META[status] ?? { label: status, tone: "neutral" as const };
}

export function formatDaysOverdueLabel(days: number, dueDate: string | null): string {
  if (days > 0) return `Lewat ${days} hr`;
  if (!dueDate) return "Tanpa tempo";
  return "Aktif";
}

/** Computes a clean decimal preset string (`25`, `50`, or `100`%) of `balanceDue`. */
export function computePresetAmount(balanceDue: string, percent: 25 | 50 | 100): string {
  const num = Number(balanceDue);
  if (!Number.isFinite(num) || num <= 0) return "0";
  if (percent === 100) return String(Math.round(num * 100) / 100);
  const part = (num * percent) / 100;
  return String(Math.round(part));
}

/** Converts a `YYYY-MM-DD` date string into an ISO-8601 WIB noon timestamp for `paid_at`. */
export function toJakartaNoonIso(dateIso: string): string | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  if (!m) return undefined;
  return `${m[1]}-${m[2]}-${m[3]}T12:00:00+07:00`;
}

/** Builds a clean, readable suggested B2B invoice code prefix from current date. */
export function buildSuggestedInvoicePrefix(todayIso: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(todayIso.trim());
  return m ? `INV-B2B-${m[1]}${m[2]}-` : "INV-B2B-";
}

/** Returns honest explanation of Cash Ledger & P&L impact for AP vs AR payments. */
export function describeCashPnlImpact(kind: "AP" | "AR"): {
  cashImpact: string;
  pnlImpact: string;
  glNote: string;
} {
  if (kind === "AP") {
    return {
      cashImpact: "Kas Bisnis Keluar (SUPPLIER_PAYMENT)",
      pnlImpact: "Tidak menambah beban Laba Rugi (HPP dicatat saat bahan terpakai).",
      glNote: "Mode GL FULL aktif: Dr 2100 Utang Supplier / Cr 1100 Kas & Bank.",
    };
  }
  return {
    cashImpact: "Kas Bisnis Masuk (AR_PAYMENT)",
    pnlImpact: "Terpisah dari penjualan kasir ORDER_REVENUE (bebas pencatatan ganda).",
    glNote: "Mode GL FULL aktif: Dr 1100 Kas & Bank / Cr 1200 Piutang Usaha B2B.",
  };
}
