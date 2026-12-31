import type {
  PromoChannelScope,
  PromoEffectiveStatus,
  PromoType,
  PromotionRecord,
  PromotionSummary,
} from "@/lib/promotions-api";

export const PROMO_TYPE_LABELS: Record<PromoType, string> = {
  PERCENT: "Persentase (%)",
  FIXED_AMOUNT: "Nominal Tetap",
  BUNDLE: "Bundling Paket",
};

export const CHANNEL_SCOPE_LABELS: Record<PromoChannelScope, string> = {
  ALL: "Semua Kanal",
  POS: "Kasir / POS",
  STOREFRONT: "Storefront Online",
};

export const PROMO_STATUS_META: Record<
  PromoEffectiveStatus,
  { label: string; tone: "success" | "info" | "warning" | "danger" | "neutral" }
> = {
  ACTIVE: { label: "Aktif", tone: "success" },
  SCHEDULED: { label: "Terjadwal", tone: "info" },
  EXHAUSTED: { label: "Kuota Habis", tone: "warning" },
  EXPIRED: { label: "Kedaluwarsa", tone: "danger" },
  INACTIVE: { label: "Nonaktif", tone: "neutral" },
};

export function generatePromoCodeFromTitle(title: string, promoType: PromoType): string {
  const cleaned = title
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0 && !["DAN", "YANG", "UNTUK", "DI", "KE"].includes(w));
  const prefix = cleaned.slice(0, 2).map((w) => w.slice(0, 4)).join("");
  const tag = promoType === "PERCENT" ? "PCT" : promoType === "BUNDLE" ? "BND" : "VCR";
  const base = prefix || tag;
  return base.slice(0, 12).replace(/[^A-Z0-9_-]/g, "");
}

export function buildPromoFilterChips(summary?: PromotionSummary) {
  if (!summary) return [];
  return [
    { id: "", label: "Semua", count: summary.total_promos },
    { id: "ACTIVE", label: "Aktif", count: summary.active_now_count },
    { id: "SCHEDULED", label: "Terjadwal", count: summary.scheduled_count },
    { id: "EXHAUSTED", label: "Kuota Habis", count: summary.exhausted_count },
    { id: "EXPIRED", label: "Kedaluwarsa", count: summary.expired_count },
    { id: "INACTIVE", label: "Nonaktif", count: summary.inactive_count },
  ].filter((c) => c.id === "" || c.count > 0);
}

export function computePromoDiscountAmount(input: {
  subtotal: number;
  promoType: PromoType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  bundleMinQty?: number | null;
  totalQty: number;
}): number {
  const sub = Math.max(0, input.subtotal);
  if (sub <= 0 || sub < Math.max(0, input.minOrderAmount)) return 0;
  const val = Math.max(0, input.discountValue);
  let raw = 0;
  if (input.promoType === "PERCENT") {
    const pct = Math.min(100, val);
    raw = (sub * pct) / 100;
    if (input.maxDiscountAmount && input.maxDiscountAmount > 0) {
      raw = Math.min(raw, input.maxDiscountAmount);
    }
  } else if (input.promoType === "FIXED_AMOUNT") {
    raw = val;
  } else if (input.promoType === "BUNDLE") {
    const minQty = Math.max(2, input.bundleMinQty ?? 2);
    if (input.totalQty < minQty) return 0;
    raw = val;
  }
  return Math.min(sub, Math.max(0, raw));
}

export function formatPromoBenefitSummary(row: Pick<PromotionRecord, "promo_type" | "discount_value" | "max_discount_amount">): string {
  const val = Number(row.discount_value) || 0;
  if (row.promo_type === "PERCENT") {
    const cap = row.max_discount_amount ? ` (maks. Rp ${Math.round(Number(row.max_discount_amount)).toLocaleString("id-ID")})` : "";
    return `${val}%${cap}`;
  }
  return `Rp ${Math.round(val).toLocaleString("id-ID")}`;
}

export function formatDateId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}
