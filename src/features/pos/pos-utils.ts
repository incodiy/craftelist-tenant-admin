import type { PromotionRecord } from "@/lib/f6b-api";
import type { ProductModifierGroupWithItems, VariantAvailabilityDto } from "@/lib/pos-api";

export * from "./pos-storage-utils";

export const SCALE = BigInt(10000);

export const COURIER_KIND_LABELS: Record<string, string> = {
  INTERNAL: "Kurir Internal",
  INSTANT_APP: "Instan (Ojek Online)",
  EXPEDITION: "Ekspedisi",
};

export const DELIVERY_STATUS_LABELS: Record<string, string> = {
  NOT_REQUIRED: "Ambil di Toko",
  PENDING_DISPATCH: "Menunggu Kurir",
  OUT_FOR_DELIVERY: "Dalam Pengiriman",
  DELIVERED: "Terkirim",
};

export const ORDER_TYPE_LABELS: Record<string, string> = {
  WALK_IN: "Walk-In",
  PRE_ORDER: "Pre-Order",
};

export const FULFILLMENT_LABELS: Record<string, string> = {
  PICKUP: "Ambil di Toko",
  DELIVERY: "Kirim / Kurir",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Menunggu Bayar",
  AWAITING_VERIFICATION: "Menunggu Verifikasi",
  CONFIRMED: "Dikonfirmasi",
  IN_PRODUCTION: "Sedang Disiapkan",
  READY: "Siap Diambil",
  COMPLETED: "Selesai",
  EXPIRED: "Kedaluwarsa",
  VOIDED: "Dibatalkan",
  REFUNDED: "Direfund",
};

export const SHIFT_STATUS_LABELS: Record<string, string> = {
  OPEN: "Terbuka",
  CLOSED: "Ditutup",
};

export const CHANNEL_TYPE_LABELS: Record<string, string> = {
  CASH: "Tunai",
  STATIC_QRIS: "QRIS Statis",
  MANUAL_TRANSFER: "Transfer Manual",
  DYNAMIC_QRIS: "QRIS Dinamis",
  VIRTUAL_ACCOUNT: "Virtual Account",
  EWALLET: "E-Wallet",
};

export interface PosCartModifier {
  id: string;
  name: string;
  priceDelta: string;
}

export interface PosCartLine {
  lineKey: string;
  productId: string;
  variantId: string;
  sku: string;
  name: string;
  imageUrl?: string | null;
  unitPrice: string;
  productFulfillmentMode?: string;
  availableQty?: string | null;
  prepTimeMinutes: number;
  poLeadTimeHours?: number;
  recipePrepMinutes?: number;
  poQuotaWeight: number;
  qty: number;
  notes: string;
  modifiers: PosCartModifier[];
}

export interface CartConflictItem {
  lineKey: string;
  variantId: string;
  name: string;
  sku: string;
  reason: "INCOMPATIBLE_MODE" | "OUT_OF_STOCK" | "INSUFFICIENT_STOCK" | "INACTIVE" | "PRICE_CHANGED";
  message: string;
  currentQty: number;
  maxAllowedQty: number;
  latestPrice?: string;
}

/** Parses a decimal string into exact `scale=4` BigInt (matching Rust `rust_decimal`). */
export function parseDecimalToScaled(raw?: string | number | null): bigint {
  if (raw === null || raw === undefined) return BigInt(0);
  const str = String(raw).trim();
  if (!str) return BigInt(0);
  const neg = str.startsWith("-");
  const clean = neg ? str.slice(1) : str;
  const match = clean.match(/^(\d+)(?:\.(\d*))?$/);
  if (!match) return BigInt(0);
  const intPart = match[1];
  const fracPart = (match[2] ?? "").padEnd(4, "0").slice(0, 4);
  const val = BigInt(intPart) * SCALE + BigInt(fracPart);
  return neg ? -val : val;
}

export function scaledToDecimalString(val: bigint): string {
  const neg = val < BigInt(0);
  const abs = neg ? -val : val;
  const intPart = abs / SCALE;
  const fracPart = (abs % SCALE).toString().padStart(4, "0");
  return `${neg ? "-" : ""}${intPart}.${fracPart}`;
}

export function roundScaledToRupiahInt(val: bigint): bigint {
  const neg = val < BigInt(0);
  const abs = neg ? -val : val;
  const whole = (abs + BigInt(5000)) / SCALE;
  return neg ? -whole : whole;
}

export function formatScaledRupiah(val: bigint): string {
  const whole = roundScaledToRupiahInt(val);
  const neg = whole < BigInt(0);
  const abs = neg ? -whole : whole;
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${neg ? "-" : ""}Rp ${formatted}`;
}

export function formatDecimalRupiah(raw?: string | number | null): string {
  return formatScaledRupiah(parseDecimalToScaled(raw));
}

export function formatQtyBadge(raw?: string | null): string {
  if (raw === null || raw === undefined || raw === "") return "0";
  const scaled = parseDecimalToScaled(raw);
  const intPart = scaled / SCALE;
  const frac = scaled % SCALE;
  if (frac === BigInt(0)) return intPart.toLocaleString("id-ID");
  const trimmed = frac.toString().padStart(4, "0").replace(/0+$/, "");
  return `${intPart.toLocaleString("id-ID")},${trimmed}`;
}

export function stripHtmlPreview(html?: string | null, maxLen = 90): string {
  if (!html) return "";
  const plain = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen - 1).trimEnd()}…`;
}

export function computeLineUnitScaled(line: Pick<PosCartLine, "unitPrice" | "modifiers">): bigint {
  const base = parseDecimalToScaled(line.unitPrice);
  const mods = line.modifiers.reduce((acc, m) => acc + parseDecimalToScaled(m.priceDelta), BigInt(0));
  return base + mods;
}

export function buildCartLineKey(variantId: string, modifierIds: string[]): string {
  const sorted = [...modifierIds].sort().join(",");
  return `${variantId}::${sorted}`;
}

export function validatePromoForCart(
  promo: PromotionRecord | undefined,
  promoCodeInput: string,
  subtotalScaled: bigint,
  todayIso: string,
  totalQty = 0,
): { matched: PromotionRecord | null; valid: boolean; reason: string | null } {
  const code = promoCodeInput.trim().toUpperCase();
  if (!code) return { matched: null, valid: true, reason: null };
  if (!promo) return { matched: null, valid: false, reason: `Kode "${code}" tidak ditemukan atau nonaktif.` };
  if (!promo.is_active) return { matched: promo, valid: false, reason: "Promo sedang tidak aktif." };
  if (promo.channel_scope === "STOREFRONT") {
    return { matched: promo, valid: false, reason: "Promo ini hanya berlaku di Storefront online." };
  }
  const nowMs = Date.now();
  const fromMs = promo.valid_from ? Date.parse(promo.valid_from) : NaN;
  const untilMs = promo.valid_until ? Date.parse(promo.valid_until) : NaN;
  if (!Number.isNaN(fromMs) && nowMs < fromMs) {
    return { matched: promo, valid: false, reason: `Promo berlaku mulai ${promo.valid_from.slice(0, 10)}.` };
  }
  if (!Number.isNaN(untilMs) && nowMs > untilMs) {
    return { matched: promo, valid: false, reason: `Promo telah berakhir pada ${promo.valid_until.slice(0, 10)}.` };
  }
  if (Number.isNaN(fromMs) && promo.valid_from && todayIso < promo.valid_from.slice(0, 10)) {
    return { matched: promo, valid: false, reason: `Promo berlaku mulai ${promo.valid_from.slice(0, 10)}.` };
  }
  if (promo.quota_total !== null && promo.quota_total !== undefined && promo.quota_used >= promo.quota_total) {
    return { matched: promo, valid: false, reason: "Kuota promo sudah habis." };
  }
  const minOrder = parseDecimalToScaled(promo.min_order_amount);
  if (subtotalScaled < minOrder) {
    return { matched: promo, valid: false, reason: `Minimum belanja ${formatScaledRupiah(minOrder)} untuk kode ini.` };
  }
  const reqQty = Math.max(2, promo.bundle_min_qty || 2);
  if (promo.promo_type === "BUNDLE" && (promo.bundle_items?.length ?? 0) === 0 && totalQty < reqQty) {
    return { matched: promo, valid: false, reason: `Promo bundling memerlukan minimal ${reqQty} item di keranjang.` };
  }
  return { matched: promo, valid: true, reason: null };
}

function mulPctScaled(amountScaled: bigint, pctScaled: bigint): bigint {
  return (amountScaled * pctScaled + BigInt(500000)) / (BigInt(100) * SCALE);
}

export interface PosPricingResult {
  subtotal: bigint;
  discount: bigint;
  deliveryFee: bigint;
  serviceCharge: bigint;
  tax: bigint;
  total: bigint;
}

export function computePosPricing(input: {
  lines: PosCartLine[];
  promo?: PromotionRecord | null;
  promoValid?: boolean;
  deliveryFeeRaw?: string | null;
  taxEnabled: boolean;
  taxRatePctRaw?: string | null;
  serviceChargePctRaw?: string | null;
}): PosPricingResult {
  const subtotal = input.lines.reduce(
    (acc, line) => acc + computeLineUnitScaled(line) * BigInt(Math.max(0, line.qty)),
    BigInt(0),
  );
  const totalQty = input.lines.reduce((acc, line) => acc + Math.max(0, line.qty), 0);
  let discount = BigInt(0);
  if (input.promo && input.promoValid) {
    const valScaled = parseDecimalToScaled(input.promo.discount_value);
    const maxDiscScaled = input.promo.max_discount_amount ? parseDecimalToScaled(input.promo.max_discount_amount) : BigInt(0);
    const reqBundleQty = Math.max(2, input.promo.bundle_min_qty || 2);
    if (input.promo.promo_type === "PERCENT") {
      const cappedPct = valScaled > BigInt(100) * SCALE ? BigInt(100) * SCALE : valScaled;
      discount = mulPctScaled(subtotal, cappedPct);
      if (maxDiscScaled > BigInt(0) && discount > maxDiscScaled) discount = maxDiscScaled;
    } else if (input.promo.promo_type === "FIXED_AMOUNT") {
      discount = valScaled;
    } else if (input.promo.promo_type === "BUNDLE" && totalQty >= reqBundleQty) {
      discount = valScaled;
    }
    if (discount > subtotal) discount = subtotal;
  }
  const taxableBase = subtotal - discount;
  const serviceCharge = mulPctScaled(taxableBase, parseDecimalToScaled(input.serviceChargePctRaw));
  const tax = input.taxEnabled
    ? mulPctScaled(taxableBase + serviceCharge, parseDecimalToScaled(input.taxRatePctRaw))
    : BigInt(0);
  const deliveryFee = parseDecimalToScaled(input.deliveryFeeRaw);
  const total = taxableBase + serviceCharge + tax + deliveryFee;
  return { subtotal, discount, deliveryFee, serviceCharge, tax, total };
}

export function validateModifierSelection(
  groups: ProductModifierGroupWithItems[],
  selectedByGroup: Record<string, string[]>,
): { valid: boolean; error: string | null } {
  for (const g of groups) {
    const picked = selectedByGroup[g.id] ?? [];
    const minReq = g.is_required ? Math.max(1, g.min_select) : g.min_select;
    if (picked.length < minReq) {
      return { valid: false, error: `Grup "${g.name}" wajib memilih minimal ${minReq} opsi.` };
    }
    if (g.selection_mode === "SINGLE" && picked.length > 1) {
      return { valid: false, error: `Grup "${g.name}" hanya boleh memilih 1 opsi.` };
    }
    if (g.max_select > 0 && picked.length > g.max_select) {
      return { valid: false, error: `Grup "${g.name}" maksimal ${g.max_select} opsi.` };
    }
  }
  return { valid: true, error: null };
}

export function resolvePreviewDeliveryFee(
  zoneFlatFee?: string | null,
  courierDefaultFee?: string | null,
): string {
  if (zoneFlatFee !== undefined && zoneFlatFee !== null && String(zoneFlatFee).trim() !== "") {
    return String(zoneFlatFee);
  }
  if (courierDefaultFee !== undefined && courierDefaultFee !== null && String(courierDefaultFee).trim() !== "") {
    return String(courierDefaultFee);
  }
  return "0";
}

export function isWalkInStockExceeded(
  orderType: "WALK_IN" | "PRE_ORDER",
  availableQty: string | number | null | undefined,
  currentQty: number,
): boolean {
  if (orderType !== "WALK_IN" || availableQty === null || availableQty === undefined || availableQty === "") return false;
  return BigInt(currentQty + 1) * SCALE > parseDecimalToScaled(availableQty);
}

/**
 * Generates clean, unique quick-cash denominations (`Uang Pas` + rounded bills) with zero duplicates (`P1-7`).
 */
export function buildUniqueQuickCashOptions(payableWhole: number): Array<{ label: string; val: number }> {
  const base = Math.max(0, Math.round(payableWhole));
  if (base === 0) return [{ label: "Uang Pas", val: 0 }];
  const seen = new Set<number>([base]);
  const out: Array<{ label: string; val: number }> = [{ label: "Uang Pas", val: base }];
  const candidates = [
    Math.ceil(base / 10_000) * 10_000,
    Math.ceil(base / 20_000) * 20_000,
    Math.ceil(base / 50_000) * 50_000,
    Math.ceil(base / 100_000) * 100_000,
    base + 10_000,
  ];
  for (const val of candidates) {
    if (val > base && !seen.has(val)) {
      seen.add(val);
      out.push({ label: `Rp ${val.toLocaleString("id-ID")}`, val });
    }
    if (out.length >= 4) break;
  }
  return out;
}

/**
 * Evaluates cart lines against fresh backend availability (`P0-11` tab switch & `P1-11` HeldCart recall).
 */
export function evaluateCartConflicts(
  lines: PosCartLine[],
  availList: VariantAvailabilityDto[],
  targetOrderType: "WALK_IN" | "PRE_ORDER",
): CartConflictItem[] {
  const byVariant = new Map(availList.map((a) => [a.variant_id, a]));
  const totalByVariant = new Map<string, number>();
  for (const l of lines) {
    totalByVariant.set(l.variantId, (totalByVariant.get(l.variantId) ?? 0) + l.qty);
  }
  const conflicts: CartConflictItem[] = [];
  for (const l of lines) {
    const info = byVariant.get(l.variantId);
    if (!info || !info.product_available || !info.is_active) {
      conflicts.push({
        lineKey: l.lineKey,
        variantId: l.variantId,
        name: l.name,
        sku: l.sku,
        reason: "INACTIVE",
        message: "Produk/varian sudah nonaktif atau dihapus.",
        currentQty: l.qty,
        maxAllowedQty: 0,
      });
      continue;
    }
    if (!info.mode_compatible) {
      conflicts.push({
        lineKey: l.lineKey,
        variantId: l.variantId,
        name: l.name,
        sku: l.sku,
        reason: "INCOMPATIBLE_MODE",
        message:
          targetOrderType === "WALK_IN"
            ? "Khusus Pre-Order — tidak tersedia untuk Walk-In."
            : "Khusus Ready Stock (Walk-In) — tidak tersedia untuk Pre-Order.",
        currentQty: l.qty,
        maxAllowedQty: 0,
        latestPrice: info.selling_price,
      });
      continue;
    }
    if (targetOrderType === "WALK_IN") {
      const availWhole = Number(parseDecimalToScaled(info.available_qty) / SCALE);
      const requested = totalByVariant.get(l.variantId) ?? l.qty;
      if (availWhole <= 0) {
        conflicts.push({
          lineKey: l.lineKey,
          variantId: l.variantId,
          name: l.name,
          sku: l.sku,
          reason: "OUT_OF_STOCK",
          message: "Stok Walk-In habis di outlet aktif.",
          currentQty: l.qty,
          maxAllowedQty: 0,
          latestPrice: info.selling_price,
        });
        continue;
      }
      if (requested > availWhole) {
        conflicts.push({
          lineKey: l.lineKey,
          variantId: l.variantId,
          name: l.name,
          sku: l.sku,
          reason: "INSUFFICIENT_STOCK",
          message: `Sisa stok ${availWhole} (di keranjang ${requested}).`,
          currentQty: l.qty,
          maxAllowedQty: availWhole,
          latestPrice: info.selling_price,
        });
        continue;
      }
    }
    if (parseDecimalToScaled(l.unitPrice) !== parseDecimalToScaled(info.selling_price)) {
      conflicts.push({
        lineKey: l.lineKey,
        variantId: l.variantId,
        name: l.name,
        sku: l.sku,
        reason: "PRICE_CHANGED",
        message: `Harga diperbarui: ${formatDecimalRupiah(l.unitPrice)} → ${formatDecimalRupiah(info.selling_price)}.`,
        currentQty: l.qty,
        maxAllowedQty: l.qty,
        latestPrice: info.selling_price,
      });
    }
  }
  return conflicts;
}
