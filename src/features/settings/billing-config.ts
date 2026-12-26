export type BillingTone = "success" | "info" | "warning" | "danger" | "neutral";

export interface StatusMeta {
  label: string;
  tone: BillingTone;
}

export const BILLING_MODE_LABELS: Record<string, string> = {
  PAID: "Berbayar",
  TRIAL: "Uji Coba Gratis",
  INTERNAL_COMPED: "Gratis Internal",
};

export const BILLING_CYCLE_LABELS: Record<string, string> = {
  MONTHLY: "Bulanan (30 hari)",
  ANNUAL: "Tahunan (365 hari)",
  NONE: "Belum Dipilih",
};

export const SUB_STATUS_META: Record<string, StatusMeta> = {
  ACTIVE: { label: "Aktif", tone: "success" },
  TRIAL: { label: "Uji Coba", tone: "info" },
  GRACE_PERIOD: { label: "Masa Tenggang", tone: "warning" },
  EXPIRED: { label: "Kedaluwarsa", tone: "danger" },
  CANCELLED: { label: "Dihentikan", tone: "danger" },
};

export const INVOICE_STATUS_META: Record<string, StatusMeta> = {
  PENDING: { label: "Menunggu Bayar", tone: "warning" },
  PAID: { label: "Lunas", tone: "success" },
  EXPIRED: { label: "Kedaluwarsa", tone: "danger" },
  VOID: { label: "Dibatalkan", tone: "neutral" },
};

export function getBillingModeLabel(mode: string | null | undefined): string {
  if (!mode) return "-";
  return BILLING_MODE_LABELS[mode] ?? mode.replace(/_/g, " ");
}

export function getBillingCycleLabel(cycle: string | null | undefined): string {
  if (!cycle) return "-";
  return BILLING_CYCLE_LABELS[cycle] ?? cycle.replace(/_/g, " ");
}

export function getSubscriptionStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) return { label: "Tidak Diketahui", tone: "neutral" };
  return SUB_STATUS_META[status] ?? { label: status.replace(/_/g, " "), tone: "neutral" };
}

export function getInvoiceStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) return { label: "-", tone: "neutral" };
  return INVOICE_STATUS_META[status] ?? { label: status.replace(/_/g, " "), tone: "neutral" };
}

export function canViewBilling(role: string | null | undefined): boolean {
  return role === "OWNER" || role === "ADMIN_OUTLET";
}

export function canCheckoutBilling(role: string | null | undefined): boolean {
  return role === "OWNER";
}

export function isGraceOrExpired(status: string | null | undefined): boolean {
  return status === "GRACE_PERIOD" || status === "EXPIRED" || status === "CANCELLED";
}

export function annualSavingsPct(monthlyStr: string, annualStr: string): number {
  const monthly = Number(monthlyStr);
  const annual = Number(annualStr);
  if (!Number.isFinite(monthly) || !Number.isFinite(annual) || monthly <= 0) return 0;
  const fullYear = monthly * 12;
  if (annual >= fullYear) return 0;
  return Math.round(((fullYear - annual) / fullYear) * 100);
}

export function formatBillingDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatBillingDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatQuotaLabel(used: number, max: number): string {
  return `${used} / ${max === 0 ? "∞" : max}`;
}

export function generateCheckoutIdempotencyKey(planCode: string, cycle: "MONTHLY" | "ANNUAL"): string {
  const suffix =
    typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `bill-${planCode.toLowerCase()}-${cycle.toLowerCase()}-${suffix}`;
}
