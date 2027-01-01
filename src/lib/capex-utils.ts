export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

export const CAPEX_STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: "Aktif", tone: "success" },
  UNDER_MAINTENANCE: { label: "Perawatan", tone: "warning" },
  DISPOSED: { label: "Dilepas", tone: "danger" },
};

export const DEPRECIATION_STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  DEPRECIABLE: { label: "Berjalan", tone: "info" },
  NOT_STARTED: { label: "Belum Mulai", tone: "neutral" },
  FULLY_DEPRECIATED: { label: "Habis Susut", tone: "success" },
  NON_DEPRECIABLE: { label: "Non-Susut", tone: "warning" },
  DISPOSED: { label: "Dilepas", tone: "danger" },
};

export const ROI_FILTER_OPTIONS = [
  { value: "", label: "Semua Status ROI" },
  { value: "PAID_BACK", label: "Sudah Balik Modal" },
  { value: "IN_PROGRESS", label: "Dalam Pengembalian" },
  { value: "PRE_CUTOVER", label: "Pra-Cutover (Arsip)" },
  { value: "FULLY_DEPRECIATED", label: "Habis Susut" },
] as const;

export const MONTH_OPTIONS = [
  { value: "1", label: "Januari" },
  { value: "2", label: "Februari" },
  { value: "3", label: "Maret" },
  { value: "4", label: "April" },
  { value: "5", label: "Mei" },
  { value: "6", label: "Juni" },
  { value: "7", label: "Juli" },
  { value: "8", label: "Agustus" },
  { value: "9", label: "September" },
  { value: "10", label: "Oktober" },
  { value: "11", label: "November" },
  { value: "12", label: "Desember" },
] as const;

/** Strips trailing `.0000` from decimal strings so numeric edit inputs stay clean. */
export function stripDecimalZeros(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed.includes(".")) return trimmed;
  return trimmed.replace(/\.?0+$/, "");
}

/** Computes rounded integer rupiah salvage preview from acquisition cost & category salvage %. */
export function computeAutoSalvage(costStr: string, salvagePctStr: string): string {
  const cost = Number(costStr);
  const pct = Number(salvagePctStr);
  if (!Number.isFinite(cost) || cost <= 0 || !Number.isFinite(pct) || pct <= 0) {
    return "0";
  }
  const capped = Math.min(100, Math.max(0, pct));
  return String(Math.round((cost * capped) / 100));
}

/** Mirrors server straight-line depreciation formula for instant 2-column form preview. */
export function computeMonthlyStraightLinePreview(
  costStr: string,
  salvageStr: string,
  usefulLifeStr: string,
): { depreciableBase: number; monthlyAmount: number; valid: boolean; error?: string } {
  const cost = Number(costStr || 0);
  const salvage = Number(salvageStr || 0);
  const life = Number(usefulLifeStr || 0);
  if (!Number.isFinite(cost) || cost <= 0) {
    return { depreciableBase: 0, monthlyAmount: 0, valid: false };
  }
  if (!Number.isFinite(salvage) || salvage < 0) {
    return { depreciableBase: 0, monthlyAmount: 0, valid: false, error: "Nilai residu tidak boleh negatif." };
  }
  if (salvage > cost) {
    return { depreciableBase: 0, monthlyAmount: 0, valid: false, error: "Nilai residu tidak boleh melebihi nilai akuisisi." };
  }
  const base = cost - salvage;
  if (!Number.isFinite(life) || life <= 0) {
    return { depreciableBase: base, monthlyAmount: 0, valid: true };
  }
  return { depreciableBase: base, monthlyAmount: Math.round(base / life), valid: true };
}

/** Builds a clean 2–4 character uppercase prefix for asset code suggestions. */
export function suggestCodePrefix(categoryCode?: string | null, assetName?: string | null): string {
  const fromCat = (categoryCode ?? "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase();
  if (fromCat.length >= 2) return fromCat;
  const fromName = (assetName ?? "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase();
  if (fromName.length >= 2) return fromName;
  return "CPX";
}

export function capexStatusMeta(status: string) {
  return CAPEX_STATUS_META[status] ?? { label: status, tone: "neutral" as const };
}

export function depreciationStatusMeta(status: string) {
  return DEPRECIATION_STATUS_META[status] ?? { label: status, tone: "neutral" as const };
}
