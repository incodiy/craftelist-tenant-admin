import type { PosCartLine } from "./pos-utils";

export const POS_DISPLAY_CHANNEL = "craftelist-pos-display";
export const POS_DISPLAY_STORAGE_KEY = "craftelist:pos:display:latest";
export const POS_DISPLAY_OPEN_MODE_KEY = "craftelist:pos:display-open-mode";
export const POS_DISPLAY_REQUEST_STATE = "REQUEST_STATE";
export const POS_RECEIPT_PAPER_KEY = "craftelist:pos:receipt-paper";
const POS_QUEUE_URL_KEY = "craftelist:pos:queue-url";

export type DisplayOpenMode = "window" | "tab";
export type ReceiptPaperWidth = "58mm" | "80mm";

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
  timezone?: string;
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

function safeTimeZone(tz?: string | null): string {
  const candidate = tz?.trim() || "Asia/Jakarta";
  try {
    new Intl.DateTimeFormat("id-ID", { timeZone: candidate });
    return candidate;
  } catch {
    return "Asia/Jakarta";
  }
}

export function getTzShortLabel(tz?: string | null): string {
  const eff = safeTimeZone(tz);
  try {
    const parts = new Intl.DateTimeFormat("id-ID", {
      timeZone: eff,
      timeZoneName: "short",
    }).formatToParts(new Date());
    return parts.find((p) => p.type === "timeZoneName")?.value ?? eff;
  } catch {
    return eff;
  }
}

export function formatEtaTime(iso?: string | null, timeZone?: string | null): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: safeTimeZone(timeZone),
  }).format(dt);
}

export function formatClockInTz(date: Date, timeZone?: string | null, withSeconds = false): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" } : {}),
    timeZone: safeTimeZone(timeZone),
  }).format(date);
}

export function formatDateTimeInTz(val?: string | null, timeZone?: string | null): string {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: safeTimeZone(timeZone),
  }).format(d);
}

export function formatEtaMinutesFromNow(iso?: string | null, nowMs = Date.now()): number | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return Math.max(1, Math.ceil((dt.getTime() - nowMs) / 60000));
}

export function getTodayIsoInTimezone(timeZone?: string | null, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function getTimeInTimezone(timeZone?: string | null, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: safeTimeZone(timeZone),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hh === "24" ? "00" : hh}:${mm}`;
}

/**
 * Converts a wall-clock `YYYY-MM-DD` + `HH:MM` inside `timeZone` into an exact UTC ISO string,
 * avoiding browser-timezone skew (`P0-14`).
 */
export function buildZonedIsoString(
  dateIso: string,
  timeHm: string,
  timeZone?: string | null,
): string {
  const [y, m, d] = dateIso.split("-").map((v) => Number(v));
  const [hh, mm] = (timeHm || "09:00").split(":").map((v) => Number(v));
  const eff = safeTimeZone(timeZone);
  const naiveUtcMs = Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  const probe = new Date(naiveUtcMs);
  const localParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: eff,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(probe);
  const partNum = (t: string) => Number(localParts.find((p) => p.type === t)?.value ?? "0");
  const lh = partNum("hour") === 24 ? 0 : partNum("hour");
  const tzAsUtcMs = Date.UTC(
    partNum("year"),
    partNum("month") - 1,
    partNum("day"),
    lh,
    partNum("minute"),
    partNum("second"),
  );
  const offsetMs = tzAsUtcMs - naiveUtcMs;
  return new Date(naiveUtcMs - offsetMs).toISOString();
}

/**
 * Calculates server-aligned suggested PO `serving_at` and optional `production_start_date`
 * in the tenant's IANA timezone (`P1-8`).
 */
export function computePoScheduleDefaults(
  lines: Array<Pick<PosCartLine, "prepTimeMinutes" | "poLeadTimeHours" | "recipePrepMinutes">>,
  now: Date = new Date(),
  timeZone?: string | null,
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
  let serving: Date;
  if (maxLeadHours > 0) {
    serving = new Date(now.getTime() + maxLeadHours * 3_600_000);
    const rem = serving.getUTCMinutes() % 30;
    if (rem > 0) serving = new Date(serving.getTime() + (30 - rem) * 60_000);
  } else {
    const tomorrowBase = new Date(now.getTime() + 86_400_000);
    const tomorrowIso = getTodayIsoInTimezone(timeZone, tomorrowBase);
    serving = new Date(buildZonedIsoString(tomorrowIso, "09:00", timeZone));
  }
  const start = new Date(serving.getTime() - maxPrepMinutes * 60_000);
  const todayIso = getTodayIsoInTimezone(timeZone, now);
  const rawStartIso = getTodayIsoInTimezone(timeZone, start);
  return {
    maxLeadHours,
    maxPrepMinutes,
    servingDateIso: getTodayIsoInTimezone(timeZone, serving),
    servingTimeLocal: getTimeInTimezone(timeZone, serving),
    productionStartDateIso: rawStartIso < todayIso ? todayIso : rawStartIso,
  };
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
    return window.localStorage.getItem(POS_DISPLAY_OPEN_MODE_KEY) === "tab" ? "tab" : "window";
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

export function loadReceiptPaperWidth(): ReceiptPaperWidth {
  if (typeof window === "undefined") return "80mm";
  try {
    return window.localStorage.getItem(POS_RECEIPT_PAPER_KEY) === "58mm" ? "58mm" : "80mm";
  } catch {
    return "80mm";
  }
}

export function saveReceiptPaperWidth(width: ReceiptPaperWidth): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(POS_RECEIPT_PAPER_KEY, width);
  } catch {
    // Ignore storage errors
  }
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

export function openPosExternalView(path: string, windowName: string, mode: DisplayOpenMode): boolean {
  const win =
    mode === "window"
      ? window.open(path, windowName, "popup=yes,width=1280,height=800,menubar=no,toolbar=no,location=no,status=no")
      : window.open(path, "_blank", "noopener");
  if (!win) return false;
  if (mode === "window") win.focus();
  return true;
}
