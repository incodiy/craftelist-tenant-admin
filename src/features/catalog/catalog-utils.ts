import type { StatusTone } from "@craftelist/ui/primitives";
import type { InventoryItemType } from "../../lib/inventory-items-api";

export type CatalogFulfillmentMode = "MADE_TO_STOCK" | "MADE_TO_ORDER_PO" | "HYBRID";

export const ITEM_TYPE_META: Record<InventoryItemType, { label: string; tone: StatusTone }> = {
  RAW_MATERIAL: { label: "Bahan Baku", tone: "info" },
  PACKAGING: { label: "Kemasan", tone: "neutral" },
  SUB_RECIPE: { label: "Sub-Resep", tone: "warning" },
  FINISHED_GOOD: { label: "Produk Jadi", tone: "success" },
};

export const ITEM_TYPE_OPTIONS: ReadonlyArray<{ value: InventoryItemType; label: string }> = (
  Object.keys(ITEM_TYPE_META) as InventoryItemType[]
).map((key) => ({ value: key, label: ITEM_TYPE_META[key].label }));

export const FULFILLMENT_MODE_LABELS: Record<CatalogFulfillmentMode, string> = {
  HYBRID: "Hybrid (Ready + PO)",
  MADE_TO_STOCK: "Ready Stock",
  MADE_TO_ORDER_PO: "Pre-Order",
};

export const SELECTION_MODE_LABELS: Record<string, string> = {
  SINGLE: "Pilih Satu",
  MULTI: "Pilih Banyak",
};

export const DEDUCTION_TRIGGER_LABELS: Record<string, string> = {
  ON_PRODUCTION: "Saat Produksi",
  ON_SALE_FULFILLMENT: "Saat Penjualan",
};

export function slugifyProductName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isValidProductSlug(raw: string): boolean {
  const s = raw.trim();
  return s.length >= 1 && s.length <= 120 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);
}

/** Suggests a clean uppercase SKU prefix from item type & name (e.g. "BHN-DCC-01"). */
export function suggestInventorySku(itemType: InventoryItemType, name: string): string {
  const prefix =
    itemType === "RAW_MATERIAL"
      ? "BHN"
      : itemType === "PACKAGING"
        ? "KMS"
        : itemType === "SUB_RECIPE"
          ? "SUB"
          : "PRD";
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const token = words.length > 0 ? words[0].slice(0, 4) : "ITEM";
  return `${prefix}-${token}-01`;
}

/** Validates modifier group min/max rules client-side to mirror PG16 CHECK constraints. */
export function validateModifierGroupBounds(
  selectionMode: "SINGLE" | "MULTI",
  minSelect: number,
  maxSelect: number,
): string | null {
  if (!Number.isInteger(minSelect) || minSelect < 0) return "Minimal pilihan harus bilangan bulat ≥ 0.";
  if (!Number.isInteger(maxSelect) || maxSelect < 0) return "Maksimal pilihan harus bilangan bulat ≥ 0.";
  if (maxSelect < minSelect) return "Maksimal pilihan tidak boleh lebih kecil dari minimal pilihan.";
  if (selectionMode === "SINGLE" && maxSelect > 1) return "Mode Pilih Satu maksimal hanya boleh 1 pilihan.";
  return null;
}

/** Exact BigInt decimal comparison (scale 4) to find minimum selling price without float drift. */
function toScaledInt(raw: string): bigint {
  const cleaned = raw.trim();
  if (!cleaned) return 0n;
  const neg = cleaned.startsWith("-");
  const unsigned = neg ? cleaned.slice(1) : cleaned;
  const [intPart = "0", fracRaw = ""] = unsigned.split(".");
  const i = BigInt(intPart.replace(/[^0-9]/g, "") || "0");
  const f = BigInt(fracRaw.replace(/[^0-9]/g, "").padEnd(4, "0").slice(0, 4));
  const scaled = i * 10000n + f;
  return neg ? -scaled : scaled;
}

/** Exact BigInt scale-4 multiplication of two non-negative decimal strings (no float drift). */
export function multiplyDecimalExact(aRaw: string, bRaw: string): string {
  const scaled = toScaledInt(aRaw) * toScaledInt(bRaw);
  const divided = scaled / 10000n; // back to scale 4
  const intPart = divided / 10000n;
  const fracPart = (divided % 10000n).toString().padStart(4, "0").replace(/0+$/, "");
  return fracPart ? `${intPart.toString()}.${fracPart}` : intPart.toString();
}

export function getMinVariantPrice(
  variants: ReadonlyArray<{ selling_price: string; is_active?: boolean }>,
): string {
  const active = variants.filter((v) => v.is_active !== false);
  const pool = active.length > 0 ? active : variants;
  if (pool.length === 0) return "0";
  let best = pool[0].selling_price;
  let bestVal = toScaledInt(best);
  for (let i = 1; i < pool.length; i += 1) {
    const val = toScaledInt(pool[i].selling_price);
    if (val < bestVal) {
      bestVal = val;
      best = pool[i].selling_price;
    }
  }
  return best;
}

export function formatFulfillmentMode(raw: string): string {
  return FULFILLMENT_MODE_LABELS[raw as CatalogFulfillmentMode] ?? raw;
}
