import type { ReportExportType } from "../../lib/exports-api";

export interface ReportTypeMeta {
  value: ReportExportType;
  label: string;
  description: string;
  ownerOnly: boolean;
  allowedRoles?: readonly string[];
  enterprise?: boolean;
}

export const REPORT_TYPE_LIST: readonly ReportTypeMeta[] = [
  {
    value: "SALES_SUMMARY",
    label: "Rekap Penjualan & PO",
    description: "Ringkasan order, kanal, subtotal, diskon, pajak, titipan DP, & status void/refund.",
    ownerOnly: false,
  },
  {
    value: "BATCH_HPP",
    label: "HPP per Batch Produksi",
    description: "Biaya bahan aktual, Direct COGS per unit, dan beban waste/spoilage per batch.",
    ownerOnly: true,
    allowedRoles: ["OWNER"],
  },
  {
    value: "FEFO_MOVEMENTS",
    label: "Mutasi & Saldo FEFO",
    description: "Riwayat keluar-masuk stok per lot, tanggal kedaluwarsa, qty, dan nilai mutasi.",
    ownerOnly: false,
  },
  {
    value: "CASHIER_SHIFTS",
    label: "Laporan Register & Shift Kas",
    description: "Kas awal, kas ekspektasi, hitungan fisik, selisih, dan alasan tutup shift.",
    ownerOnly: false,
  },
  {
    value: "PROFIT_AND_LOSS",
    label: "Laba Rugi (Dual-Costing)",
    description: "Omzet bersih, Direct COGS aktual, beban BISNIS, waste, & pengecualian PRIBADI.",
    ownerOnly: true,
    allowedRoles: ["OWNER", "FINANCE_ADMIN"],
  },
  {
    value: "HR_ATTENDANCE_PAYROLL",
    label: "Rekap Absensi & Payroll SDM",
    description: "Kehadiran, telat, lembur, missing clock-out, dan take-home pay bulanan.",
    ownerOnly: false,
    allowedRoles: ["OWNER", "HR_ADMIN"],
    enterprise: true,
  },
  {
    value: "GL_TRIAL_BALANCE",
    label: "Neraca Saldo (Trial Balance GL)",
    description: "Ringkasan debit, kredit, dan saldo akhir seluruh akun Buku Besar bisnis.",
    ownerOnly: false,
    allowedRoles: ["OWNER", "FINANCE_ADMIN"],
    enterprise: true,
  },
  {
    value: "GATEWAY_INV_RECON",
    label: "Rekonsiliasi Gateway & Persediaan",
    description: "Kontrol nilai lot FEFO vs GL Persediaan serta selisih settlement payment gateway.",
    ownerOnly: false,
    allowedRoles: ["OWNER", "FINANCE_ADMIN"],
    enterprise: true,
  },
];

export function availableReportTypesForRole(
  role: string | null | undefined,
  includeEnterprise: boolean = true,
): ReportTypeMeta[] {
  const norm = (role ?? "").trim().toUpperCase();
  return REPORT_TYPE_LIST.filter((r) => {
    if (r.enterprise && !includeEnterprise) return false;
    if (r.allowedRoles) return r.allowedRoles.includes(norm);
    return !r.ownerOnly || norm === "OWNER";
  });
}

export function labelReportType(raw: string): string {
  const found = REPORT_TYPE_LIST.find((r) => r.value === raw);
  return found?.label ?? raw;
}

export function labelExportStatus(status: string): string {
  switch (status.trim().toUpperCase()) {
    case "QUEUED":
      return "Dalam Antrean";
    case "PROCESSING":
      return "Memproses";
    case "COMPLETED":
      return "Siap Diunduh";
    case "FAILED":
      return "Gagal";
    default:
      return status || "—";
  }
}

export function toneForExportStatus(status: string): "success" | "warning" | "danger" | "info" {
  switch (status.trim().toUpperCase()) {
    case "COMPLETED":
      return "success";
    case "FAILED":
      return "danger";
    case "PROCESSING":
      return "warning";
    default:
      return "info";
  }
}

export function validateReportDateRange(
  dateFrom: string,
  dateTo: string,
  isFull: boolean = false,
): string | null {
  if (!dateFrom || !dateTo) return "Tanggal awal dan tanggal akhir wajib diisi.";
  const from = new Date(`${dateFrom}T00:00:00Z`);
  const to = new Date(`${dateTo}T00:00:00Z`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return "Format tanggal tidak valid (gunakan YYYY-MM-DD).";
  }
  if (to < from) return "Tanggal akhir tidak boleh lebih awal dari tanggal awal.";
  const maxDays = isFull ? 366 : 90;
  const days = Math.floor((to.getTime() - from.getTime()) / 86_400_000) + 1;
  if (days > maxDays) {
    return `Rentang tanggal laporan maksimal ${maxDays} hari pada paket Anda.`;
  }
  return null;
}

export function defaultMonthRange(now = new Date()): { dateFrom: string; dateTo: string } {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return { dateFrom: `${y}-${m}-01`, dateTo: `${y}-${m}-${d}` };
}
