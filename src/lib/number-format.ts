export type SubstitutionTier = "PREMIUM" | "STANDARD" | "ECONOMY";

export const SUBSTITUTION_TIER_OPTIONS: Array<{ value: SubstitutionTier; label: string }> = [
  { value: "PREMIUM", label: "Premium" },
  { value: "STANDARD", label: "Standar" },
  { value: "ECONOMY", label: "Ekonomis" },
];

export const SUBSTITUTION_TIER_META: Record<
  SubstitutionTier,
  { label: string; tone: "info" | "neutral" | "success" }
> = {
  PREMIUM: { label: "Premium", tone: "info" },
  STANDARD: { label: "Standar", tone: "neutral" },
  ECONOMY: { label: "Ekonomis", tone: "success" },
};

/**
 * Formats decimal strings without trailing zeros and caps visible fraction digits (default 2).
 * Example: `"80.0000" -> "80"`, `"18.5000" -> "18.5"`, `"242.2907" -> "242.29"`.
 */
export function formatCleanDecimal(
  raw: string | number | null | undefined,
  maxDecimals = 2,
): string {
  if (raw === null || raw === undefined) return "";
  const text = String(raw).trim();
  if (!text) return "";
  const n = Number(text);
  if (!Number.isFinite(n)) return text;
  if (maxDecimals <= 0) return String(Math.round(n));
  const fixed = n.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, "");
}

/**
 * Formats total currency amounts as whole Rupiah with Indonesian thousands separators.
 */
export function formatRpRounded(raw: string | number | null | undefined): string {
  const n = Number(raw ?? 0);
  if (!Number.isFinite(n)) return "Rp 0";
  return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(n))}`;
}

/**
 * Formats unit cost (`Rp/gr`, `Rp/ml`, etc.) keeping up to 2 meaningful decimals when fractional.
 */
export function formatUnitCostRp(raw: string | number | null | undefined): string {
  const n = Number(raw ?? 0);
  if (!Number.isFinite(n)) return "Rp 0";
  const rounded = Math.round(n * 100) / 100;
  const hasFraction = Math.abs(rounded - Math.trunc(rounded)) > 0.0001;
  return `Rp ${new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: hasFraction ? 1 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(rounded)}`;
}

/**
 * Client-side preview only (`server` recomputes authoritatively with `rust_decimal` on save).
 */
export function computePackUnitCostPreview(
  packPriceRaw: string,
  packSizeRaw: string,
): number | null {
  const price = Number(packPriceRaw);
  const size = Number(packSizeRaw);
  if (!Number.isFinite(price) || !Number.isFinite(size) || price < 0 || size <= 0) {
    return null;
  }
  return price / size;
}

/**
 * Builds an uppercase ASCII code from a friendly substitution group name.
 */
export function buildSubstitutionGroupCode(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s_-]+/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 60);
}

/**
 * Friendly unit label without redundant technical prefix when code and name match.
 */
export function formatFriendlyUnitLabel(code?: string, name?: string): string {
  const c = (code ?? "").trim();
  const n = (name ?? "").trim();
  if (!n) return c || "-";
  if (!c || c.toLowerCase() === n.toLowerCase()) return n;
  return `${n} (${c})`;
}
