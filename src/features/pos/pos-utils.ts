import type { PromotionRecord } from "@/lib/f6b-api";
import type { ProductModifierGroupWithItems } from "@/lib/pos-api";

export const SCALE = BigInt(10000);
export const POS_DISPLAY_CHANNEL = "craftelist-pos-display";
export const POS_DISPLAY_STORAGE_KEY = "craftelist:pos:display:latest";
export const POS_DISPLAY_OPEN_MODE_KEY = "craftelist:pos:display-open-mode";
export const POS_DISPLAY_REQUEST_STATE = "REQUEST_STATE";

export type DisplayOpenMode = "window" | "tab";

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
  prepTimeMinutes: number;
  poLeadTimeHours?: number;
  recipePrepMinutes?: number;
  poQuotaWeight: number;
  qty: number;
  notes: string;
  modifiers: PosCartModifier[];
}

export interface HeldCart {
  id: string;
  label: string;
  savedAt: string;
  orderType: "WALK_IN" | "PRE_ORDER";
  fulfillmentType: "PICKUP" | "DELIVERY";
  pickupDate: string;
  productionStartDate?: string;
  servingTime?: string;
  courierId?: string;
  promoCode: string;
  deliveryZoneId: string;
  deliveryAddress: string;
  lines: PosCartLine[];
}

export interface PosDisplaySnapshot {
  tenantName: string;
  outletName: string;
  mode: "IDLE" | "CART" | "PAYMENT" | "RECEIPT";
  orderType: "WALK_IN" | "PRE_ORDER";
  lines: Array<{
    name: string;
    qty: number;
    lineTotal: string;
    imageUrl?: string | null;
    modifiers: string[];
  }>;
  subtotal: string;
  discount: string;
  deliveryFee: string;
  serviceCharge: string;
  tax: string;
  total: string;
  paymentMethodName?: string;
  staticQrisUrl?: string | null;
  cashTendered?: string;
  change?: string;
  orderNo?: string;
  queueLabel?: string | null;
  estimatedReadyAt?: string | null;
  updatedAt: string;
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

export function formatEtaTime(iso?: string | null): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

export function formatEtaMinutesFromNow(iso?: string | null, nowMs = Date.now()): number | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return Math.max(1, Math.ceil((dt.getTime() - nowMs) / 60000));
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
): { matched: PromotionRecord | null; valid: boolean; reason: string | null } {
  const code = promoCodeInput.trim().toUpperCase();
  if (!code) return { matched: null, valid: true, reason: null };
  if (!promo) return { matched: null, valid: false, reason: `Kode "${code}" tidak ditemukan atau nonaktif.` };
  if (!promo.is_active) return { matched: promo, valid: false, reason: "Promo sedang tidak aktif." };
  const fromDate = promo.valid_from ? promo.valid_from.slice(0, 10) : null;
  const untilDate = promo.valid_until ? promo.valid_until.slice(0, 10) : null;
  if (fromDate && todayIso < fromDate) return { matched: promo, valid: false, reason: `Promo berlaku mulai ${fromDate}.` };
  if (untilDate && todayIso > untilDate) return { matched: promo, valid: false, reason: `Promo telah berakhir pada ${untilDate}.` };
  if (promo.quota_total !== null && promo.quota_total !== undefined && promo.quota_used >= promo.quota_total) {
    return { matched: promo, valid: false, reason: "Kuota promo sudah habis." };
  }
  const minOrder = parseDecimalToScaled(promo.min_order_amount);
  if (subtotalScaled < minOrder) {
    return {
      matched: promo,
      valid: false,
      reason: `Minimum belanja ${formatScaledRupiah(minOrder)} untuk kode ini.`,
    };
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
    if (input.promo.promo_type === "PERCENT") {
      discount = mulPctScaled(subtotal, valScaled);
    } else if (input.promo.promo_type === "FIXED_AMOUNT") {
      discount = valScaled;
    } else if (input.promo.promo_type === "BUNDLE" && totalQty >= 2) {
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

export function publishDisplayState(snapshot: PosDisplaySnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(POS_DISPLAY_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Storage quota guard — display snapshot contains zero tokens/PII
  }
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const ch = new BroadcastChannel(POS_DISPLAY_CHANNEL);
    ch.postMessage(snapshot);
    ch.close();
  } catch {
    // Non-critical cross-tab display broadcast
  }
}

export function loadDisplaySnapshot(): PosDisplaySnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(POS_DISPLAY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PosDisplaySnapshot;
    return parsed && typeof parsed === "object" && "mode" in parsed ? parsed : null;
  } catch {
    return null;
  }
}

export function loadDisplayOpenMode(): DisplayOpenMode {
  if (typeof window === "undefined") return "window";
  try {
    const saved = window.localStorage.getItem(POS_DISPLAY_OPEN_MODE_KEY);
    return saved === "tab" ? "tab" : "window";
  } catch {
    return "window";
  }
}

export function saveDisplayOpenMode(mode: DisplayOpenMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(POS_DISPLAY_OPEN_MODE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Calculates server-aligned suggested PO `serving_at` and optional `production_start_date`
 * based on max `po_lead_time_hours` and batch `estimated_prep_minutes` across cart items.
 */
export function computePoScheduleDefaults(
  lines: Array<Pick<PosCartLine, "prepTimeMinutes" | "poLeadTimeHours" | "recipePrepMinutes">>,
  now: Date = new Date(),
): {
  maxLeadHours: number;
  maxPrepMinutes: number;
  servingDateIso: string;
  servingTimeLocal: string;
  productionStartDateIso: string;
} {
  const maxLeadHours = lines.reduce((m, l) => Math.max(m, Math.max(0, l.poLeadTimeHours ?? 0)), 0);
  const maxPrepMinutes = lines.reduce(
    (m, l) => Math.max(m, Math.max(l.recipePrepMinutes ?? 0, l.prepTimeMinutes ?? 0)),
    0,
  );
  const serving = new Date(now.getTime());
  if (maxLeadHours > 0) {
    serving.setMinutes(serving.getMinutes() + maxLeadHours * 60);
    const rem = serving.getMinutes() % 30;
    if (rem > 0) serving.setMinutes(serving.getMinutes() + (30 - rem));
    serving.setSeconds(0, 0);
  } else {
    serving.setDate(serving.getDate() + 1);
    serving.setHours(9, 0, 0, 0);
  }
  const toIsoDate = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const toLocalTime = (d: Date) =>
    `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const start = new Date(serving.getTime() - maxPrepMinutes * 60_000);
  const todayIso = toIsoDate(now);
  const rawStartIso = toIsoDate(start);
  return {
    maxLeadHours,
    maxPrepMinutes,
    servingDateIso: toIsoDate(serving),
    servingTimeLocal: toLocalTime(serving),
    productionStartDateIso: rawStartIso < todayIso ? todayIso : rawStartIso,
  };
}

/**
 * Resolves effective delivery fee preview: zone flat_fee takes precedence;
 * courier default_fee acts as fallback when no zone is selected.
 */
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

function heldCartStorageKey(tenantId: string, outletId: string): string {
  return `craftelist:pos:held:${tenantId}:${outletId}`;
}

export function loadHeldCarts(tenantId: string, outletId: string): HeldCart[] {
  if (typeof window === "undefined" || !tenantId || !outletId) return [];
  try {
    const raw = window.localStorage.getItem(heldCartStorageKey(tenantId, outletId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HeldCart[]) : [];
  } catch {
    return [];
  }
}

export function saveHeldCarts(tenantId: string, outletId: string, carts: HeldCart[]): void {
  if (typeof window === "undefined" || !tenantId || !outletId) return;
  try {
    window.localStorage.setItem(heldCartStorageKey(tenantId, outletId), JSON.stringify(carts.slice(0, 12)));
  } catch {
    // Storage quota guard
  }
}

export function isWalkInStockExceeded(
  orderType: "WALK_IN" | "PRE_ORDER",
  availableQty: string | number | null | undefined,
  currentQty: number,
): boolean {
  if (orderType !== "WALK_IN" || availableQty === null || availableQty === undefined || availableQty === "") return false;
  return BigInt(currentQty + 1) * BigInt(10000) > parseDecimalToScaled(availableQty);
}

const POS_QUEUE_URL_KEY = "craftelist:pos:queue-url";

/** Persists the non-sensitive public queue URL (slug + outlet) so sidebar launches work without a session. */
export function saveQueueUrl(url: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(POS_QUEUE_URL_KEY, url);
  } catch {
    // Ignore storage errors
  }
}

export function loadQueueUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(POS_QUEUE_URL_KEY);
  } catch {
    return null;
  }
}

/** Opens a POS secondary screen following the active Jendela/Tab preference. Returns false if blocked. */
export function openPosExternalView(path: string, windowName: string, mode: DisplayOpenMode): boolean {
  const win =
    mode === "window"
      ? window.open(path, windowName, "popup=yes,width=1280,height=800,menubar=no,toolbar=no,location=no,status=no")
      : window.open(path, "_blank", "noopener");
  if (!win) return false;
  if (mode === "window") win.focus();
  return true;
}
