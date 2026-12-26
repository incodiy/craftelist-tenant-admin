import type { CockpitPnlSummary } from "@/lib/cockpit-api";

export type CockpitPreset =
  | "today"
  | "7d"
  | "30d"
  | "month"
  | "3m"
  | "6m"
  | "9m"
  | "1y"
  | "custom";

export const PRIMARY_PERIOD_OPTIONS: ReadonlyArray<{ id: CockpitPreset; label: string }> = [
  { id: "today", label: "Hari Ini" },
  { id: "7d", label: "7 Hari" },
  { id: "30d", label: "30 Hari" },
  { id: "month", label: "Bulan Ini" },
];

export const EXTENDED_PERIOD_OPTIONS: ReadonlyArray<{ id: CockpitPreset; label: string }> = [
  { id: "3m", label: "3 Bulan" },
  { id: "6m", label: "6 Bulan" },
  { id: "9m", label: "9 Bulan" },
  { id: "1y", label: "1 Tahun" },
  { id: "custom", label: "Tanggal Kustom" },
];

export const ALL_PERIOD_LABELS: Record<string, string> = {
  today: "Hari Ini",
  "7d": "7 Hari Terakhir",
  "30d": "30 Hari Terakhir",
  month: "Bulan Ini",
  "3m": "3 Bulan Terakhir",
  "6m": "6 Bulan Terakhir",
  "9m": "9 Bulan Terakhir",
  "1y": "1 Tahun Terakhir",
  custom: "Rentang Kustom",
};

export const GRANULARITY_LABELS: Record<string, string> = {
  DAILY: "Harian",
  WEEKLY: "Mingguan",
  MONTHLY: "Bulanan",
};

export const CHANNEL_LABELS: Record<string, string> = {
  WEB_POS: "Web POS Kasir",
  STOREFRONT_WEB: "Storefront Online",
  DESKTOP_POS: "Desktop POS",
  MOBILE_POS: "Mobile POS",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Menunggu Bayar",
  AWAITING_VERIFICATION: "Perlu Verifikasi",
  CONFIRMED: "Dikonfirmasi",
  IN_PRODUCTION: "Sedang Diproduksi",
  READY: "Siap Diambil",
  COMPLETED: "Selesai",
  VOIDED: "Dibatalkan",
  REFUNDED: "Refund",
  EXPIRED: "Kedaluwarsa",
};

export const ORDER_STATUS_TONES: Record<
  string,
  "neutral" | "success" | "warning" | "danger" | "info"
> = {
  PENDING_PAYMENT: "warning",
  AWAITING_VERIFICATION: "danger",
  CONFIRMED: "info",
  IN_PRODUCTION: "info",
  READY: "success",
  COMPLETED: "success",
  VOIDED: "neutral",
  REFUNDED: "danger",
  EXPIRED: "neutral",
};

export const CASH_SEGMENT_META: Record<
  string,
  { label: string; color: string; shortLabel: string }
> = {
  OPERATIONAL_EXPENSE: {
    label: "Operasional Dapur & Toko",
    shortLabel: "OpEx",
    color: "#E0865B",
  },
  SUPPLIER_PAYMENT: {
    label: "Pembayaran Supplier",
    shortLabel: "Supplier",
    color: "#60A5FA",
  },
  CAPEX_OUT: {
    label: "Investasi Aset (CapEx)",
    shortLabel: "CapEx",
    color: "#C084FC",
  },
  OWNER_DRAW: {
    label: "Tarik Pribadi (Owner)",
    shortLabel: "Pribadi",
    color: "#FBBF24",
  },
  OTHER_OUT: {
    label: "Pengeluaran Bisnis Lain",
    shortLabel: "Lainnya",
    color: "#94A3B8",
  },
};

export const ENTRY_KIND_LABELS: Record<string, string> = {
  OPERATIONAL_EXPENSE: "Biaya Operasional",
  OWNER_DRAW: "Tarik Pribadi",
  PO_DEPOSIT_LIABILITY: "Titipan DP PO",
  ORDER_REVENUE: "Pendapatan Order",
  DP_FORFEIT_OTHER_INCOME: "DP Hangus",
  SUPPLIER_PAYMENT: "Bayar Supplier",
  REFUND_OUT: "Refund Pelanggan",
  CAPITAL_INJECTION: "Suntikan Modal",
  CAPEX_OUT: "Investasi CapEx",
};

export const PAYMENT_KIND_LABELS: Record<string, string> = {
  FULL: "Lunas",
  DEPOSIT_DP: "Titipan DP",
  BALANCE_SETTLEMENT: "Pelunasan",
  REFUND: "Refund",
  DP_FORFEIT: "DP Hangus",
};

export const VERIFICATION_LABELS: Record<string, string> = {
  AUTO_VERIFIED: "Terverifikasi Otomatis",
  VERIFIED: "Terverifikasi",
  PENDING_MANUAL: "Menunggu Verifikasi",
  REJECTED: "Ditolak",
};

export const LOT_HEALTH_META: Record<
  string,
  { label: string; color: string; href: string }
> = {
  HEALTHY: { label: "Aman (>7 Hari)", color: "#22C55E", href: "/inventory?tab=lots" },
  EXPIRING_7D: { label: "Segera Exp (≤7h)", color: "#F59E0B", href: "/inventory?tab=lots" },
  EXPIRED: { label: "Kedaluwarsa", color: "#EF4444", href: "/inventory?tab=lots" },
  CONFLICT: { label: "Konflik Stok", color: "#DC2626", href: "/inventory?tab=alerts" },
};

export const ALERT_CATEGORY_META: Record<
  string,
  { label: string; href: string; cta: string }
> = {
  LOW_STOCK: { label: "Stok Menipis", href: "/inventory/purchases/create", cta: "Catat Beli" },
  EXPIRING_SOON: { label: "Hampir Kedaluwarsa", href: "/inventory?tab=lots", cta: "Cek Lot FEFO" },
  EXPIRED_PENDING_WRITEOFF: {
    label: "Lot Kedaluwarsa",
    href: "/inventory?tab=lots",
    cta: "Write-Off Lot",
  },
  OFFLINE_STOCK_CONFLICT: {
    label: "Konflik Stok",
    href: "/inventory?tab=opnames",
    cta: "Stock Opname",
  },
  PO_MATERIAL_SHORTAGE: {
    label: "Kurang Bahan PO",
    href: "/production",
    cta: "Cek Produksi",
  },
  MARGIN_EROSION: {
    label: "Margin Tergerus",
    href: "/hpp-simulator",
    cta: "Cek HPP",
  },
};

export const DONUT_PALETTE = [
  "#E0865B",
  "#60A5FA",
  "#4ADE80",
  "#C084FC",
  "#FBBF24",
  "#F87171",
  "#38BDF8",
];

export function toNum(val: string | number | null | undefined): number {
  const n = Number(val ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function formatRpExact(val: string | number): string {
  const n = Math.round(toNum(val));
  const abs = Math.abs(n).toLocaleString("id-ID");
  return n < 0 ? `-Rp ${abs}` : `Rp ${abs}`;
}

export function formatRpCompact(val: string | number): string {
  const n = toNum(val);
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  if (abs >= 1_000) return `${sign}Rp ${(abs / 1_000).toFixed(0)} rb`;
  return `${sign}Rp ${Math.round(abs)}`;
}

export function formatDateId(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00+07:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export function getJakartaTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function calcDelta(
  current: string | number,
  previous: string | number,
): { label: string; direction: "up" | "down" | "flat" | "new" } {
  const cur = toNum(current);
  const prev = toNum(previous);
  if (prev === 0 && cur === 0) return { label: "0%", direction: "flat" };
  if (prev === 0) return { label: "Baru", direction: "new" };
  const pct = ((cur - prev) / Math.abs(prev)) * 100;
  if (Math.abs(pct) < 0.05) return { label: "0%", direction: "flat" };
  const formatted = `${pct > 0 ? "+" : ""}${pct.toFixed(1).replace(".", ",")}%`;
  return { label: formatted, direction: pct > 0 ? "up" : "down" };
}

export function validateCustomRange(from: string, to: string): string | null {
  if (!from || !to) return "Pilih tanggal awal dan tanggal akhir terlebih dahulu.";
  if (to < from) return "Tanggal akhir tidak boleh lebih awal dari tanggal awal.";
  const diffDays =
    Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
  if (diffDays > 366) return "Rentang tanggal maksimal 366 hari per pencarian.";
  return null;
}

export interface WaterfallStep {
  key: string;
  label: string;
  base: number;
  amount: number;
  actualValue: number;
  color: string;
  isTotal: boolean;
}

export function buildWaterfallSteps(pnl: CockpitPnlSummary): WaterfallStep[] {
  const gross = toNum(pnl.gross_revenue_completed);
  const refund = toNum(pnl.refund_contra_revenue);
  const netRev = toNum(pnl.net_revenue);
  const cogs = toNum(pnl.direct_cogs_actual);
  const gp = toNum(pnl.gross_profit);
  const waste = toNum(pnl.waste_spoilage_expense);
  const opex = toNum(pnl.business_operational_expense);
  const dpForfeit = toNum(pnl.dp_forfeit_other_income);
  const netProfit = toNum(pnl.net_business_profit);

  const stepDown = (key: string, label: string, running: number, deduct: number, color: string) => ({
    next: running - deduct,
    step: {
      key,
      label,
      base: Math.max(0, Math.min(running, running - deduct)),
      amount: Math.abs(deduct),
      actualValue: -deduct,
      color,
      isTotal: false,
    },
  });

  const s1 = stepDown("refund", "Refund", gross, refund, "#F87171");
  const s2 = stepDown("cogs", "COGS Aktual", netRev, cogs, "#FB923C");
  const s3 = stepDown("waste", "Waste", gp, waste, "#FBBF24");
  const s4 = stepDown("opex", "OpEx Bisnis", s3.next, opex, "#C084FC");

  return [
    { key: "gross", label: "Omzet Bruto", base: 0, amount: Math.max(0, gross), actualValue: gross, color: "#60A5FA", isTotal: true },
    s1.step,
    { key: "net_rev", label: "Omzet Bersih", base: 0, amount: Math.max(0, netRev), actualValue: netRev, color: "#E0865B", isTotal: true },
    s2.step,
    { key: "gp", label: "Laba Kotor", base: 0, amount: Math.max(0, gp), actualValue: gp, color: "#34D399", isTotal: true },
    s3.step,
    s4.step,
    {
      key: "forfeit",
      label: "DP Hangus",
      base: Math.max(0, Math.min(s4.next, s4.next + dpForfeit)),
      amount: Math.abs(dpForfeit),
      actualValue: dpForfeit,
      color: "#38BDF8",
      isTotal: false,
    },
    {
      key: "net_profit",
      label: "Laba Bersih",
      base: 0,
      amount: Math.abs(netProfit),
      actualValue: netProfit,
      color: netProfit >= 0 ? "#22C55E" : "#EF4444",
      isTotal: true,
    },
  ];
}
