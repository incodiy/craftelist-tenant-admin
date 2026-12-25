import type { StatusTone } from "@craftelist/ui/primitives";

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

export function getExpiryState(
  expiryDate: string | null | undefined,
  todayIso = new Date().toISOString().slice(0, 10),
): { kind: "ok" | "soon" | "expired" | "none"; label: string } {
  if (!expiryDate) return { kind: "none", label: "Tanpa Kedaluwarsa" };
  const expMs = Date.parse(`${expiryDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(expMs) || Number.isNaN(todayMs)) {
    return { kind: "ok", label: expiryDate };
  }
  const diffDays = Math.round((expMs - todayMs) / 86_400_000);
  if (diffDays < 0) return { kind: "expired", label: "Kedaluwarsa" };
  if (diffDays <= 7) return { kind: "soon", label: diffDays === 0 ? "Hari Ini" : `≤ ${diffDays} Hari` };
  return { kind: "ok", label: expiryDate };
}
