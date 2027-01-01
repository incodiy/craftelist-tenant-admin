/**
 * Pure UI-free helpers for Buku Kas (`PRD-F-13`, `SP-07`, `Enh-26`).
 * Keep free of `@/` path aliases so Vitest can import cleanly.
 */

export const ALL_CASH_ENTRY_KINDS = [
  "OPERATIONAL_EXPENSE",
  "OWNER_DRAW",
  "PO_DEPOSIT_LIABILITY",
  "CAPITAL_INJECTION",
  "SUPPLIER_PAYMENT",
  "CAPEX_OUT",
  "PAYROLL_EXPENSE",
  "EMPLOYEE_CASH_ADVANCE",
  "ORDER_REVENUE",
  "REFUND_OUT",
  "DP_FORFEIT_OTHER_INCOME",
  "AR_PAYMENT",
] as const;

export type CashEntryKindCode = (typeof ALL_CASH_ENTRY_KINDS)[number];

export const MANUAL_CASH_ENTRY_KINDS: readonly CashEntryKindCode[] = [
  "OPERATIONAL_EXPENSE",
  "OWNER_DRAW",
  "CAPITAL_INJECTION",
  "PO_DEPOSIT_LIABILITY",
];

export const ENTRY_KIND_LABELS: Record<string, string> = {
  OPERATIONAL_EXPENSE: "Beban Operasional",
  OWNER_DRAW: "Prive Pemilik",
  PO_DEPOSIT_LIABILITY: "Titipan DP Pre-Order",
  CAPITAL_INJECTION: "Setoran Modal",
  SUPPLIER_PAYMENT: "Pembayaran Pemasok",
  CAPEX_OUT: "Investasi Aset (CapEx)",
  PAYROLL_EXPENSE: "Beban Gaji & Payroll",
  EMPLOYEE_CASH_ADVANCE: "Pencairan Kasbon",
  ORDER_REVENUE: "Pendapatan Pesanan",
  REFUND_OUT: "Pengembalian Dana",
  DP_FORFEIT_OTHER_INCOME: "DP Hangus (Lain-Lain)",
  AR_PAYMENT: "Pelunasan Piutang B2B",
};

export const ENTRY_KIND_DESCRIPTIONS: Record<string, string> = {
  OPERATIONAL_EXPENSE: "Pengeluaran rutin usaha (gas, listrik, air, upah harian, kurir) yang langsung mengurangi Laba Bersih P&L.",
  OWNER_DRAW: "Penarikan kas untuk kebutuhan pribadi pemilik. Terisolasi penuh & tidak mengurangi Laba Bersih usaha.",
  CAPITAL_INJECTION: "Tambahan modal usaha dari pemilik. Menambah saldo kas bisnis tanpa dihitung sebagai omzet.",
  PO_DEPOSIT_LIABILITY: "Uang muka titipan Pre-Order manual. Dicatat sebagai kewajiban titipan sampai pesanan selesai.",
};

export interface CashEntryRuleMeta {
  allocation: "BISNIS" | "PRIBADI";
  direction: "IN" | "OUT";
  manualAllowed: boolean;
}

export const CASH_ENTRY_RULES: Record<CashEntryKindCode, CashEntryRuleMeta> = {
  OPERATIONAL_EXPENSE: { allocation: "BISNIS", direction: "OUT", manualAllowed: true },
  OWNER_DRAW: { allocation: "PRIBADI", direction: "OUT", manualAllowed: true },
  CAPITAL_INJECTION: { allocation: "BISNIS", direction: "IN", manualAllowed: true },
  PO_DEPOSIT_LIABILITY: { allocation: "BISNIS", direction: "IN", manualAllowed: true },
  SUPPLIER_PAYMENT: { allocation: "BISNIS", direction: "OUT", manualAllowed: false },
  CAPEX_OUT: { allocation: "BISNIS", direction: "OUT", manualAllowed: false },
  PAYROLL_EXPENSE: { allocation: "BISNIS", direction: "OUT", manualAllowed: false },
  EMPLOYEE_CASH_ADVANCE: { allocation: "BISNIS", direction: "OUT", manualAllowed: false },
  ORDER_REVENUE: { allocation: "BISNIS", direction: "IN", manualAllowed: false },
  REFUND_OUT: { allocation: "BISNIS", direction: "OUT", manualAllowed: false },
  DP_FORFEIT_OTHER_INCOME: { allocation: "BISNIS", direction: "IN", manualAllowed: false },
  AR_PAYMENT: { allocation: "BISNIS", direction: "IN", manualAllowed: false },
};

export function getEntryKindLabel(kind: string | null | undefined): string {
  if (!kind) return "—";
  return ENTRY_KIND_LABELS[kind] ?? kind;
}

export function getManualKindsForAllocation(allocation: "" | "BISNIS" | "PRIBADI"): CashEntryKindCode[] {
  if (!allocation) return [];
  return MANUAL_CASH_ENTRY_KINDS.filter((k) => CASH_ENTRY_RULES[k].allocation === allocation);
}

export interface PnlImpactPreview {
  tone: "danger" | "warning" | "info" | "neutral";
  badge: string;
  heading: string;
  description: string;
}

export function describePnlImpact(
  allocation: "" | "BISNIS" | "PRIBADI",
  entryKind: string,
): PnlImpactPreview {
  if (!allocation) {
    return {
      tone: "warning",
      badge: "Wajib Pilih Alokasi",
      heading: "Pilih Kas Bisnis atau Kas Pribadi terlebih dahulu",
      description: "Sesuai standar SP-07, sistem tidak pernah menebak alokasi kas secara otomatis.",
    };
  }
  if (allocation === "PRIBADI") {
    return {
      tone: "neutral",
      badge: "Di Luar P&L",
      heading: "Dikecualikan dari Laba Rugi Usaha",
      description: "Tercatat terpisah pada ringkasan Kas Pribadi Pemilik dan hanya dapat dilihat oleh OWNER.",
    };
  }
  if (entryKind === "OPERATIONAL_EXPENSE") {
    return {
      tone: "danger",
      badge: "Masuk Beban P&L",
      heading: "Mengurangi Laba Bersih Usaha",
      description: "Dihitung dalam pos Beban Operasional Bisnis pada Laporan Laba Rugi sesuai tanggal kejadian.",
    };
  }
  if (entryKind === "CAPITAL_INJECTION") {
    return {
      tone: "info",
      badge: "Ekuitas / Modal",
      heading: "Menambah Kas Bisnis (Bukan Omzet)",
      description: "Dicatat sebagai arus kas masuk modal pemilik sehingga tidak menggelembungkan omzet penjualan.",
    };
  }
  if (entryKind === "PO_DEPOSIT_LIABILITY") {
    return {
      tone: "info",
      badge: "Titipan Kewajiban",
      heading: "Titipan DP Pre-Order (Belum Omzet)",
      description: "Menambah saldo kas bisnis sebagai titipan. Omzet & HPP baru diakui saat pesanan selesai diserahkan.",
    };
  }
  return {
    tone: "neutral",
    badge: "Arus Kas",
    heading: "Tercatat di Buku Kas Bisnis",
    description: "Tidak memengaruhi Beban Operasional Laba Rugi secara langsung.",
  };
}

export interface SourceLinkInfo {
  label: string;
  href: string;
}

export function getSourceModuleLink(refTable: string | null | undefined): SourceLinkInfo | null {
  switch (refTable) {
    case "supplier_payments":
      return { label: "Utang Supplier", href: "/finance/payables-ar" };
    case "receivable_payments":
      return { label: "Piutang B2B", href: "/finance/payables-ar" };
    case "capex_assets":
      return { label: "CapEx & ROI", href: "/finance/capex" };
    case "payroll_runs":
      return { label: "Payroll", href: "/hr/payroll" };
    case "employee_cash_advances":
      return { label: "Kasbon SDM", href: "/hr/payroll" };
    case "orders":
      return { label: "Pesanan & PO", href: "/orders" };
    default:
      return null;
  }
}

export function canReverseCashEntry(
  entry: {
    allocation: string;
    ref_table?: string | null;
    reversal_of_id?: string | null;
    is_reversed?: boolean;
  },
  canReversePerm: boolean,
  isOwner: boolean,
): boolean {
  if (!canReversePerm && !isOwner) return false;
  if (entry.allocation === "PRIBADI" && !isOwner) return false;
  if (entry.ref_table) return false;
  if (entry.reversal_of_id) return false;
  if (entry.is_reversed) return false;
  return true;
}

export type CashDatePreset = "7d" | "30d" | "month" | "90d" | "all";

function shiftIsoDays(isoDate: string, deltaDays: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return isoDate;
  return new Date(ms + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

export function buildCashDatePresetRange(
  preset: CashDatePreset,
  todayIso: string,
): { dateFrom: string; dateTo: string } {
  switch (preset) {
    case "7d":
      return { dateFrom: shiftIsoDays(todayIso, -6), dateTo: todayIso };
    case "30d":
      return { dateFrom: shiftIsoDays(todayIso, -29), dateTo: todayIso };
    case "month":
      return { dateFrom: `${todayIso.slice(0, 7)}-01`, dateTo: todayIso };
    case "90d":
      return { dateFrom: shiftIsoDays(todayIso, -89), dateTo: todayIso };
    case "all":
    default:
      return { dateFrom: "", dateTo: "" };
  }
}

export function formatCashOccurredInputValue(now = new Date(), timeZone = "Asia/Jakarta"): string {
  try {
    const parts = new Intl.DateTimeFormat("sv-SE", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
    return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
  } catch {
    return now.toISOString().slice(0, 16);
  }
}

export function localDateTimeToIsoUtc(localDateTime: string): string {
  // Interpret input as WIB (+07:00) when no offset suffix is supplied.
  const trimmed = localDateTime.trim();
  if (!trimmed) return new Date().toISOString();
  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(trimmed)) return new Date(trimmed).toISOString();
  const parsed = new Date(`${trimmed}:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}
