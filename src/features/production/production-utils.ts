import type { ProductionBatchStatus } from "../../lib/f4-production-api";

export interface BatchStatusMeta {
  label: string;
  tone: "neutral" | "info" | "success" | "danger" | "warning";
  description: string;
}

export const BATCH_STATUS_META: Record<ProductionBatchStatus, BatchStatusMeta> = {
  PLANNED: {
    label: "Terjadwal",
    tone: "neutral",
    description: "Batch siap dicek stok bahannya atau diedit sebelum mulai produksi.",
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

export const MOVEMENT_TYPE_LABEL: Record<string, string> = {
  PRODUCTION_CONSUME: "Pemakaian Bahan",
  MODIFIER_CONSUME: "Pemakaian Modifier PO",
  PRODUCTION_OUT: "Hasil Produksi (Lot Baru)",
  OPNAME_ADJ: "Penyesuaian Stok",
  WRITE_OFF: "Write-Off",
};

export function getMovementTypeLabel(type: string): string {
  return MOVEMENT_TYPE_LABEL[type] ?? type;
}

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

export function stripTrailingDecimalZeros(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined || raw === "") return "";
  const str = String(raw).trim();
  if (!str.includes(".")) return str;
  return str.replace(/0+$/, "").replace(/\.$/, "");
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

/**
 * Server-identical recipe BOM requirement calculation (`Enh-25 P0-1`):
 * matches `inventory_fefo_service.rs::expand_recipe_demand_in_tx` where
 * `qty_per_base_recipe` is multiplied directly by `multiplier` (NOT `multiplier / base_multiplier`).
 */
export function computeBomRequiredQty(
  qtyPerBaseRecipe: string | number,
  scalesWithYield: boolean,
  multiplier: string | number,
): number {
  const q = Number(qtyPerBaseRecipe);
  const m = Number(multiplier);
  if (!Number.isFinite(q) || q <= 0 || !Number.isFinite(m) || m <= 0) return 0;
  return scalesWithYield ? q * m : q;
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

export function computeYieldPercent(expectedQty: string, actualQty: string): number | null {
  const exp = Number(expectedQty);
  const act = Number(actualQty);
  if (!Number.isFinite(exp) || exp <= 0 || !Number.isFinite(act) || act < 0) return null;
  return (act / exp) * 100;
}

export function isPoOverdue(pickupDate: string | null | undefined, todayIso: string): boolean {
  if (!pickupDate || !todayIso) return false;
  return pickupDate < todayIso;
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

export function buildPurchasePrefillHref(itemId: string, shortageQty?: string, outletId?: string): string {
  const qs = new URLSearchParams({ item_id: itemId });
  if (shortageQty && Number(shortageQty) > 0) qs.set("qty", stripTrailingDecimalZeros(shortageQty));
  if (outletId) qs.set("outlet_id", outletId);
  return `/inventory/purchases/create?${qs.toString()}`;
}

export function buildBatchCreatePrefillHref(outletId?: string, itemId?: string): string {
  const qs = new URLSearchParams();
  if (outletId) qs.set("outlet_id", outletId);
  if (itemId) qs.set("item_id", itemId);
  const q = qs.toString();
  return `/production/batches/create${q ? `?${q}` : ""}`;
}

export function filterStorageLocationsForOutlet<
  T extends { id: string; outlet_id?: string | null; is_central_kitchen?: boolean },
>(locations: T[], outletId: string): T[] {
  if (!outletId) return locations;
  return locations.filter((loc) => loc.outlet_id === outletId || Boolean(loc.is_central_kitchen));
}
