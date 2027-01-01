export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

export const GL_ENTRY_SOURCE_LABELS: Record<string, string> = {
  MANUAL: "Jurnal Manual",
  CUTOVER: "Saldo Awal Cutover",
  REVERSAL: "Jurnal Pembalik",
  YEAR_END_CLOSE: "Tutup Buku Tahunan",
  GATEWAY_SETTLEMENT: "Settlement Gateway",
  DEPRECIATION: "Penyusutan Aset",
  AR_PAYMENT: "Pelunasan Piutang B2B",
  POS_SALE: "Penjualan POS",
  GATEWAY_CLEARING_SALE: "Penjualan Gateway (T+0)",
  POS_COGS: "HPP Penjualan",
  PURCHASE_RECEIVE: "Penerimaan Pembelian",
  SUPPLIER_PAYMENT: "Pembayaran Pemasok",
  WASTE_WRITE_OFF: "Write-Off / Susut",
  STOCK_OPNAME_ADJUSTMENT: "Penyesuaian Opname",
  STOCK_TRANSFER_INTER_OUTLET: "Transfer Antar-Outlet",
  CASH_ADVANCE_DISBURSEMENT: "Pencairan Kasbon",
  OWNER_DRAW_PRIVE: "Prive Pemilik",
  OWNER_CAPITAL_DEPOSIT: "Setoran Modal",
  OPERATIONAL_EXPENSE: "Beban Operasional",
  PAYROLL_EXPENSE: "Beban Gaji",
  B2B_INVOICE: "Faktur B2B",
};

export const GL_ACCOUNT_TYPE_LABELS: Record<string, string> = {
  ASSET: "Aset",
  LIABILITY: "Liabilitas",
  EQUITY: "Ekuitas",
  REVENUE: "Pendapatan",
  EXPENSE: "Beban",
};

export const GL_EVENT_LABELS: Record<string, string> = {
  pos_sale: "Penjualan Kasir / Tunai / QRIS Statis",
  gateway_clearing_sale: "Penjualan Gateway Online (T+0)",
  pos_cogs: "HPP Langsung Penjualan",
  purchase_receive: "Penerimaan Pembelian Stok",
  supplier_payment: "Pembayaran Utang Pemasok",
  waste_write_off: "Write-Off & Susut Perjalanan",
  stock_opname_adjustment: "Penyesuaian Stock Opname",
  stock_transfer_inter_outlet: "Transfer Stok Antar-Outlet",
  payroll_accrual: "Akrual Gaji Bulanan",
  payroll_payment: "Pembayaran Gaji Karyawan",
  cash_advance_disbursement: "Pencairan Kasbon Karyawan",
  capex_depreciation: "Penyusutan Aset Tetap (CapEx)",
  ar_invoice: "Penerbitan Faktur Piutang B2B",
  ar_payment: "Pelunasan Piutang B2B",
  gateway_settlement: "Settlement Clearing Gateway",
  owner_draw_prive: "Prive Pemilik Usaha",
  owner_capital_deposit: "Setoran Modal Pemilik",
  recurring_expense: "Beban Rutin Terjadwal",
};

export const GL_STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  DRAFT: { label: "Draf", tone: "neutral" },
  POSTED: { label: "Terposting", tone: "success" },
  REVERSED: { label: "Dibalik", tone: "warning" },
};

export const GL_CADENCE_LABELS: Record<string, string> = {
  MONTHLY: "Bulanan",
  QUARTERLY: "Triwulan",
  YEARLY: "Tahunan",
};

export const GL_WIRING_STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  AUTO_WIRED: { label: "Otomatis Aktif", tone: "success" },
  MANUAL_ONLY: { label: "Manual", tone: "warning" },
};

export function glSourceLabel(source: string): string {
  const key = source.trim().toUpperCase();
  return GL_ENTRY_SOURCE_LABELS[key] ?? source;
}

export function glEventLabel(eventType: string): string {
  const key = eventType.trim().toLowerCase();
  return GL_EVENT_LABELS[key] ?? eventType;
}

export function glAccountTypeLabel(accountType: string): string {
  return GL_ACCOUNT_TYPE_LABELS[accountType.trim().toUpperCase()] ?? accountType;
}

export function glStatusMeta(status: string): { label: string; tone: BadgeTone } {
  return GL_STATUS_META[status.trim().toUpperCase()] ?? { label: status, tone: "neutral" };
}

export function glCadenceLabel(cadence: string): string {
  return GL_CADENCE_LABELS[cadence.trim().toUpperCase()] ?? cadence;
}

export function glWiringMeta(status: string | undefined | null): { label: string; tone: BadgeTone } {
  const key = (status ?? "").trim().toUpperCase();
  return GL_WIRING_STATUS_META[key] ?? { label: key === "" ? "Otomatis Aktif" : status ?? "—", tone: "neutral" };
}

export interface JournalDraftLine {
  key: string;
  account_id: string;
  outlet_id: string;
  debit: string;
  credit: string;
  memo: string;
}

export interface JournalBalanceSummary {
  totalDebit: number;
  totalCredit: number;
  diff: number;
  isBalanced: boolean;
  validLineCount: number;
  hasSingleSideIssue: boolean;
}

function parseAmount(raw: string): number {
  const cleaned = raw.trim();
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

/**
 * Computes client-side live balance preview for multi-line manual journals.
 * Server remains strictly authoritative (`rust_decimal`).
 */
export function computeJournalLinesBalance(lines: JournalDraftLine[]): JournalBalanceSummary {
  let totalDebit = 0;
  let totalCredit = 0;
  let validLineCount = 0;
  let hasSingleSideIssue = false;

  for (const l of lines) {
    const dr = parseAmount(l.debit);
    const cr = parseAmount(l.credit);
    if (Number.isNaN(dr) || Number.isNaN(cr)) {
      hasSingleSideIssue = true;
      continue;
    }
    if (dr > 0 && cr > 0) {
      hasSingleSideIssue = true;
    }
    if (l.account_id && (dr > 0 || cr > 0)) {
      validLineCount += 1;
    }
    totalDebit += dr;
    totalCredit += cr;
  }

  const roundedDr = Math.round(totalDebit * 10000) / 10000;
  const roundedCr = Math.round(totalCredit * 10000) / 10000;
  const diff = Math.round((roundedDr - roundedCr) * 10000) / 10000;
  const isBalanced =
    !hasSingleSideIssue && validLineCount >= 2 && roundedDr > 0 && Math.abs(diff) < 0.0001;

  return {
    totalDebit: roundedDr,
    totalCredit: roundedCr,
    diff,
    isBalanced,
    validLineCount,
    hasSingleSideIssue,
  };
}

/** Strips trailing `.0000` decimal noise for numeric edit form prefill. */
export function trimDecimalZeros(raw: string | null | undefined): string {
  if (!raw) return "";
  const t = raw.trim();
  return t.includes(".") ? t.replace(/\.?0+$/, "") : t;
}

/** Aggregates Trial Balance rows by account type for chart visualization. */
export function aggregateTrialBalanceByType(
  rows: Array<{ account_type: string; total_debit: string; total_credit: string; ending_balance: string }>,
): Array<{ account_type: string; label: string; debit: number; credit: number; ending: number }> {
  const order = ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"];
  const map = new Map<string, { debit: number; credit: number; ending: number }>();
  for (const t of order) map.set(t, { debit: 0, credit: 0, ending: 0 });
  for (const r of rows) {
    const key = r.account_type.trim().toUpperCase();
    const cur = map.get(key) ?? { debit: 0, credit: 0, ending: 0 };
    cur.debit += Number(r.total_debit || 0);
    cur.credit += Number(r.total_credit || 0);
    cur.ending += Number(r.ending_balance || 0);
    map.set(key, cur);
  }
  return Array.from(map.entries()).map(([account_type, v]) => ({
    account_type,
    label: glAccountTypeLabel(account_type),
    debit: Math.round(v.debit),
    credit: Math.round(v.credit),
    ending: Math.round(v.ending),
  }));
}
