import type { StatusTone } from "@craftelist/ui/primitives";
import { getLocalTodayIso } from "../../lib/date-utils";

export type FeedbackState = { kind: "success" | "error"; text: string } | null;

export const PAY_STATUS_OPTIONS = [
  { value: "LUNAS", label: "Lunas" },
  { value: "PARTIAL", label: "Dibayar Sebagian" },
  { value: "TEMPO", label: "Tempo / Hutang" },
];

export const PAY_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  LUNAS: { label: "Lunas", tone: "success" },
  PARTIAL: { label: "Sebagian", tone: "warning" },
  TEMPO: { label: "Tempo", tone: "danger" },
};

export const LOT_SOURCE_META: Record<string, { label: string; tone: StatusTone }> = {
  PURCHASE: { label: "Pembelian", tone: "info" },
  PRODUCTION: { label: "Produksi", tone: "success" },
  TRANSFER: { label: "Transfer Masuk", tone: "info" },
  TRANSFER_IN: { label: "Transfer Masuk", tone: "info" },
  ADJUSTMENT: { label: "Penyesuaian / Opname", tone: "warning" },
  OPNAME_ADJUST: { label: "Opname", tone: "warning" },
};

export const OPNAME_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draf", tone: "warning" },
  COUNTING: { label: "Menghitung", tone: "info" },
  POSTED: { label: "Diposting", tone: "success" },
  CANCELLED: { label: "Dibatalkan", tone: "neutral" },
};

export const TRANSFER_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draf", tone: "warning" },
  IN_TRANSIT: { label: "Dalam Pengiriman", tone: "info" },
  RECEIVED: { label: "Diterima", tone: "success" },
  CANCELLED: { label: "Dibatalkan", tone: "neutral" },
};

export const ALERT_SEVERITY_META: Record<string, { label: string; tone: StatusTone }> = {
  CRITICAL: { label: "Kritis", tone: "danger" },
  WARN: { label: "Peringatan", tone: "warning" },
  INFO: { label: "Info", tone: "info" },
};

export const ALERT_CATEGORY_LABEL: Record<string, string> = {
  LOW_STOCK: "Stok Menipis",
  EXPIRING_SOON: "Segera Kedaluwarsa",
  EXPIRED_PENDING_WRITEOFF: "Kedaluwarsa (Perlu Write-Off)",
  PO_MATERIAL_SHORTAGE: "Kekurangan Bahan PO",
  OFFLINE_STOCK_CONFLICT: "Konflik Stok Offline",
  MARGIN_EROSION: "Margin Erosi",
};

export const WRITEOFF_OPTIONS = [
  { value: "SPOILAGE", label: "Basi / Rusak Penyimpanan" },
  { value: "EXPIRED", label: "Kedaluwarsa" },
  { value: "DAMAGED_RETURN", label: "Retur Rusak" },
  { value: "MANUAL", label: "Penyesuaian Manual" },
];

export const WRITEOFF_CONTEXT_LABEL: Record<string, string> = {
  SPOILAGE: "Basi / Rusak",
  EXPIRED: "Kedaluwarsa",
  DAMAGED_RETURN: "Retur Rusak",
  MANUAL: "Penyesuaian Manual",
};

export const MOVEMENT_TYPE_LABEL: Record<string, { label: string; tone: StatusTone }> = {
  PURCHASE_IN: { label: "Masuk Pembelian", tone: "success" },
  PRODUCTION_IN: { label: "Masuk Hasil Produksi", tone: "success" },
  PRODUCTION_OUT: { label: "Terpakai Produksi", tone: "info" },
  SALE_CONSUME: { label: "Terjual / Terpakai Order", tone: "info" },
  TRANSFER_OUT: { label: "Keluar Transfer Cabang", tone: "warning" },
  TRANSFER_IN: { label: "Masuk Transfer Cabang", tone: "success" },
  OPNAME_ADJ: { label: "Penyesuaian Opname", tone: "warning" },
  WRITE_OFF: { label: "Write-Off / Dihapus", tone: "danger" },
  VOID_RESTORE: { label: "Pengembalian Void", tone: "info" },
};

export const NOTIF_EVENT_LABEL: Record<string, string> = {
  LOW_STOCK: "Stok Menipis",
  EXPIRING_SOON: "Segera Kedaluwarsa",
  EXPIRING_SOON_H3: "Kedaluwarsa ≤ 3 Hari",
  EXPIRING_SOON_H7: "Kedaluwarsa ≤ 7 Hari",
  EXPIRED_PENDING_WRITEOFF: "Lot Kedaluwarsa (Write-Off)",
  PO_MATERIAL_SHORTAGE: "Kekurangan Bahan PO",
  OFFLINE_STOCK_CONFLICT: "Konflik Stok Offline",
  MARGIN_EROSION: "Margin Erosi",
  PO_READY: "Pesanan PO Siap Diambil",
  PO_CONFIRMED: "Pesanan PO Dikonfirmasi",
  PO_IN_PRODUCTION: "Pesanan PO Diproduksi",
  PO_BALANCE_REMINDER: "Pengingat Sisa Bayar PO",
  DIGITAL_RECEIPT: "Struk Digital",
};

export const ITEM_TYPE_LABEL: Record<string, string> = {
  RAW_MATERIAL: "Bahan Baku",
  PACKAGING: "Kemasan",
  SUB_RECIPE: "Sub-Resep",
  FINISHED_GOOD: "Barang Jadi",
};

export const TEMP_ZONE_LABEL: Record<string, string> = {
  AMBIENT: "Suhu Ruang",
  CHILLER: "Chiller (Dingin)",
  FREEZER: "Freezer (Beku)",
  DISPLAY: "Etalase",
};

export function humanizeNotifEvent(raw: string | null | undefined): string {
  if (!raw) return "-";
  const key = raw.trim().toUpperCase();
  if (NOTIF_EVENT_LABEL[key]) return NOTIF_EVENT_LABEL[key];
  return key
    .toLowerCase()
    .split("_")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

export function formatHumanDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/** Formats decimal quantities cleanly in Indonesian locale, stripping ugly `.0000` trailing zeros. */
export function formatCleanNumber(raw: string | number | null | undefined, maxDecimals = 4): string {
  if (raw === null || raw === undefined || raw === "") return "0";
  const str = String(raw).trim();
  const num = Number(str);
  if (Number.isNaN(num)) return str;
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

export function formatQty(
  raw: string | number | null | undefined,
  unitCode?: string | null,
): string {
  const formatted = formatCleanNumber(raw, 4);
  return unitCode ? `${formatted} ${unitCode}` : formatted;
}

/** Exact decimal-string summation scaled to 4 fractional digits (avoids JS float drift). */
export function sumDecimalStrings(values: ReadonlyArray<string | null | undefined>): string {
  let totalScaled = 0n;
  for (const raw of values) {
    const cleaned = (raw ?? "0").trim();
    if (!cleaned) continue;
    const negative = cleaned.startsWith("-");
    const unsigned = negative ? cleaned.slice(1) : cleaned;
    const [intPart = "0", fracRaw = ""] = unsigned.split(".");
    const intDigits = intPart.replace(/[^0-9]/g, "") || "0";
    const fracDigits = fracRaw.replace(/[^0-9]/g, "").padEnd(4, "0").slice(0, 4);
    const scaled = BigInt(intDigits) * 10000n + BigInt(fracDigits);
    totalScaled += negative ? -scaled : scaled;
  }
  const neg = totalScaled < 0n;
  const abs = neg ? -totalScaled : totalScaled;
  const whole = abs / 10000n;
  const frac = (abs % 10000n).toString().padStart(4, "0");
  return `${neg ? "-" : ""}${whole.toString()}.${frac}`;
}

export const MASKED_COST_LABEL = "Terkunci (RBAC)";

export function formatCostOrLocked(
  raw: string | null | undefined,
  costVisible: boolean | undefined,
  formatFn: (v: string) => string,
): string {
  if (!costVisible || raw === null || raw === undefined) return MASKED_COST_LABEL;
  return formatFn(raw);
}

export { compareDecimalStrings as compareDecimalStringsSafe } from "./purchase-form-utils";

export function computeOpnameLineVariance(line: {
  inventory_lot_id: string;
  system_qty: string;
  counted_qty: string;
}): string | null {
  if (!line.inventory_lot_id || line.counted_qty.trim() === "") return null;
  return sumDecimalStrings([line.counted_qty, `-${line.system_qty}`]);
}

export function getExpiryState(
  expiryDate: string | null | undefined,
  todayIso = getLocalTodayIso(),
): { kind: "ok" | "soon" | "expired" | "none"; label: string } {
  if (!expiryDate) return { kind: "none", label: "Tanpa Kedaluwarsa" };
  const expMs = Date.parse(`${expiryDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(expMs) || Number.isNaN(todayMs)) {
    return { kind: "ok", label: expiryDate };
  }
  const diffDays = Math.round((expMs - todayMs) / 86_400_000);
  if (diffDays < 0) return { kind: "expired", label: `Lewat ${Math.abs(diffDays)} hari` };
  if (diffDays <= 7) return { kind: "soon", label: diffDays === 0 ? "Hari Ini" : `≤ ${diffDays} Hari` };
  return { kind: "ok", label: expiryDate };
}

export function getDueCountdown(
  dueDate: string | null | undefined,
  paymentStatus?: string,
  todayIso = getLocalTodayIso(),
): { label: string; tone: StatusTone } | null {
  if (!dueDate || paymentStatus === "LUNAS") return null;
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(dueMs) || Number.isNaN(todayMs)) return null;
  const diffDays = Math.round((dueMs - todayMs) / 86_400_000);
  if (diffDays < 0) return { label: `Lewat ${Math.abs(diffDays)} hari`, tone: "danger" };
  if (diffDays === 0) return { label: "Jatuh tempo hari ini", tone: "danger" };
  if (diffDays <= 7) return { label: `H-${diffDays}`, tone: "warning" };
  return { label: `${diffDays} hari lagi`, tone: "info" };
}
