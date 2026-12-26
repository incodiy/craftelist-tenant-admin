export type CatalogFulfillmentMode = "MADE_TO_STOCK" | "MADE_TO_ORDER_PO" | "HYBRID";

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
