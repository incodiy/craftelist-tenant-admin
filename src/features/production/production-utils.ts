import type { ProductionBatchStatus } from "../../lib/f4-api";

export interface BatchStatusMeta {
  label: string;
  tone: "neutral" | "info" | "success" | "danger" | "warning";
  description: string;
}

export const BATCH_STATUS_META: Record<ProductionBatchStatus, BatchStatusMeta> = {
  PLANNED: {
    label: "Terjadwal",
    tone: "neutral",
    description: "Batch siap dicek stok bahannya sebelum mulai dimasak/dipanggang.",
  },
  IN_PROGRESS: {
    label: "Sedang Jalan",
    tone: "info",
    description: "Produksi aktif di dapur. Catat hasil aktual saat selesai.",
  },
  COMPLETED: {
    label: "Selesai",
    tone: "success",
    description: "Stok bahan sudah terpotong FEFO dan lot hasil produksi diterbitkan.",
  },
  FAILED_WRITTEN_OFF: {
    label: "Gagal Total",
    tone: "danger",
    description: "Hasil aktual = 0. 100% biaya bahan masuk Beban Waste produksi (single-source).",
  },
  CANCELLED: {
    label: "Dibatalkan",
    tone: "warning",
    description: "Batch dibatalkan sebelum penyelesaian. Tidak ada stok yang terpotong.",
  },
};

export function getOrderStatusLabel(status: string): string {
  switch (status) {
    case "PENDING_PAYMENT":
      return "Menunggu Bayar";
    case "AWAITING_VERIFICATION":
      return "Menunggu Verifikasi";
    case "CONFIRMED":
      return "Terkonfirmasi";
    case "IN_PRODUCTION":
      return "Dalam Produksi";
    case "READY":
      return "Siap Diambil";
    case "COMPLETED":
      return "Selesai";
    case "EXPIRED":
      return "Kedaluwarsa";
    case "VOIDED":
      return "Dibatalkan";
    case "REFUNDED":
      return "Refund";
    default:
      return status;
  }
}

/**
 * Formats a decimal string cleanly for Indonesian locale without trailing zero noise
 * (e.g. "500.0000" -> "500", "3.8667" -> "3,8667").
 */
export function formatCleanQty(raw: string | number | null | undefined, maxDecimals = 2): string {
  if (raw === null || raw === undefined || raw === "") return "0";
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return String(raw);
  return num.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatQtyWithUnit(
  raw: string | number | null | undefined,
  unit?: string | null,
  maxDecimals = 2,
): string {
  const formatted = formatCleanQty(raw, maxDecimals);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function isValidPositiveDecimal(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+(\.\d{1,4})?$/.test(trimmed)) return false;
  return Number(trimmed) > 0;
}

export function isValidNonNegativeDecimal(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+(\.\d{1,4})?$/.test(trimmed)) return false;
  return Number(trimmed) >= 0;
}

export function computeExpectedYieldPreview(
  baseMultiplier: string,
  baseYieldQty: string,
  multiplier: string,
): number | null {
  const bm = Number(baseMultiplier);
  const by = Number(baseYieldQty);
  const m = Number(multiplier);
  if (!Number.isFinite(bm) || bm <= 0 || !Number.isFinite(by) || by <= 0 || !Number.isFinite(m) || m <= 0) {
    return null;
  }
  return (by * m) / bm;
}

export function buildShortageBadge(
  confirmedShortage: string,
  potentialDemand: string,
  eligibleStock: string,
): { label: string; tone: "danger" | "warning" | "success" } {
  const shortVal = Number(confirmedShortage || 0);
  const potVal = Number(potentialDemand || 0);
  const eligVal = Number(eligibleStock || 0);
  if (shortVal > 0) {
    return { label: "Kurang Pasti", tone: "danger" };
  }
  if (potVal > eligVal) {
    return { label: "Cek Potensi", tone: "warning" };
  }
  return { label: "Cukup", tone: "success" };
}

export function filterStorageLocationsForOutlet<
  T extends { id: string; outlet_id?: string | null; is_central_kitchen?: boolean },
>(locations: T[], outletId: string): T[] {
  if (!outletId) return locations;
  return locations.filter((loc) => loc.outlet_id === outletId || Boolean(loc.is_central_kitchen));
}
