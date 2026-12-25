/**
 * Pure decimal-safe & timezone-safe helpers for the purchase creation form.
 * Zero floating-point drift on monetary/quantity math (4 fractional digits).
 */

const SCALE = 10_000n;

export function getLocalTodayIso(timeZone = "Asia/Jakarta", now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms) || !Number.isFinite(days)) return "";
  const next = new Date(ms + Math.round(days) * 86_400_000);
  return next.toISOString().slice(0, 10);
}

export function parseScaled4(raw: string | number | null | undefined): bigint {
  const cleaned = String(raw ?? "").trim();
  if (!cleaned) return 0n;
  const neg = cleaned.startsWith("-");
  const unsigned = neg ? cleaned.slice(1) : cleaned;
  if (!/^\d+(\.\d+)?$/.test(unsigned)) return 0n;
  const [intPart = "0", fracRaw = ""] = unsigned.split(".");
  const fracPart = fracRaw.padEnd(4, "0").slice(0, 4);
  const mag = BigInt(intPart) * SCALE + BigInt(fracPart);
  return neg ? -mag : mag;
}

export function formatScaled4(val: bigint, stripTrailingZeros = false): string {
  const neg = val < 0n;
  const abs = neg ? -val : val;
  const whole = abs / SCALE;
  const frac = (abs % SCALE).toString().padStart(4, "0");
  if (stripTrailingZeros) {
    const trimmed = frac.replace(/0+$/, "");
    return `${neg ? "-" : ""}${whole.toString()}${trimmed ? `.${trimmed}` : ""}`;
  }
  return `${neg ? "-" : ""}${whole.toString()}.${frac}`;
}

export function multiplyDecimalStrings(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
  stripTrailingZeros = true,
): string {
  const sa = parseScaled4(a);
  const sb = parseScaled4(b);
  if (sa === 0n || sb === 0n) return "0";
  const prod = sa * sb;
  const rounded = (prod + (prod >= 0n ? SCALE / 2n : -(SCALE / 2n))) / SCALE;
  return formatScaled4(rounded, stripTrailingZeros);
}

export function divideDecimalStrings(
  numerator: string | number | null | undefined,
  denominator: string | number | null | undefined,
  stripTrailingZeros = true,
): string {
  const n = parseScaled4(numerator);
  const d = parseScaled4(denominator);
  if (n === 0n || d === 0n) return "0";
  const scaled = (n * SCALE + (n >= 0n ? d / 2n : -(d / 2n))) / d;
  return formatScaled4(scaled, stripTrailingZeros);
}

export function compareDecimalStrings(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
): -1 | 0 | 1 {
  const sa = parseScaled4(a);
  const sb = parseScaled4(b);
  if (sa < sb) return -1;
  if (sa > sb) return 1;
  return 0;
}

/** Computes percent delta `((actual - ref) / ref) * 100` rounded to 1 decimal, or null when ref <= 0. */
export function computeCostDeltaPct(actualUnitCost: string, refUnitCost: string): number | null {
  const actual = parseScaled4(actualUnitCost);
  const ref = parseScaled4(refUnitCost);
  if (ref <= 0n || actual < 0n) return null;
  const diffPctScaled = ((actual - ref) * 1000n) / ref;
  return Number(diffPctScaled) / 10;
}

export function generateSuggestedLotCode(
  purchaseDate: string,
  skuCode: string,
  seq = 1,
): string {
  const datePart = purchaseDate.replace(/-/g, "").slice(0, 8) || "LOT";
  const cleanSku = skuCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 12) || "ITEM";
  const suffix = String(seq).padStart(2, "0");
  return `LOT-${datePart}-${cleanSku}-${suffix}`;
}

export function sanitizeDecimalInput(raw: string): string {
  const normalized = raw.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  const [head, ...rest] = normalized.split(".");
  if (rest.length === 0) return head;
  return `${head}.${rest.join("").slice(0, 4)}`;
}

export interface PurchaseOutletRef {
  id: string;
  code: string;
  name: string;
}

export interface PurchaseSupplierRef {
  id: string;
  code: string;
  name: string;
  contact_name?: string | null;
  phone?: string | null;
  default_payment_terms_days: number;
}

export interface PurchaseStorageLocationRef {
  id: string;
  warehouse_id: string;
  warehouse_name?: string | null;
  outlet_id?: string | null;
  is_central_kitchen: boolean;
  code: string;
  name: string;
  temperature_zone?: string | null;
}

export interface PurchasePaymentMethodRef {
  id: string;
  code: string;
  name: string;
  channel_type: string;
  is_active: boolean;
}

export function filterLocationsForOutlet(
  locations: ReadonlyArray<PurchaseStorageLocationRef>,
  outletId: string,
): PurchaseStorageLocationRef[] {
  if (!outletId) return [...locations];
  return locations.filter((loc) => loc.is_central_kitchen || loc.outlet_id === outletId);
}

export function findDuplicateLotCodes(codes: ReadonlyArray<string>): Set<string> {
  const counts = new Map<string, number>();
  for (const raw of codes) {
    const key = raw.trim().toUpperCase();
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const dups = new Set<string>();
  for (const [k, cnt] of counts.entries()) {
    if (cnt > 1) dups.add(k);
  }
  return dups;
}
