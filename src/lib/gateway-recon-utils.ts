export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

export const PROVIDER_LABELS: Record<string, string> = {
  MIDTRANS: "Midtrans",
  XENDIT: "Xendit",
  ESPAY: "Espay",
};

export const PROVIDER_OPTIONS = [
  { value: "MIDTRANS", label: "Midtrans" },
  { value: "XENDIT", label: "Xendit" },
  { value: "ESPAY", label: "Espay" },
] as const;

export const ITEM_KIND_LABELS: Record<string, { label: string; tone: BadgeTone }> = {
  PAYMENT: { label: "Pembayaran", tone: "success" },
  REFUND: { label: "Refund", tone: "warning" },
  CHARGEBACK: { label: "Chargeback", tone: "danger" },
  FEE_ADJUSTMENT: { label: "Penyesuaian Fee", tone: "info" },
};

export const ITEM_KIND_OPTIONS = [
  { value: "PAYMENT", label: "Pembayaran (+)" },
  { value: "REFUND", label: "Refund (−)" },
  { value: "CHARGEBACK", label: "Chargeback (−)" },
  { value: "FEE_ADJUSTMENT", label: "Penyesuaian Fee" },
] as const;

export const CHANNEL_TYPE_LABELS: Record<string, string> = {
  DYNAMIC_QRIS: "QRIS Dinamis",
  VIRTUAL_ACCOUNT: "Virtual Account",
  EWALLET: "E-Wallet",
  STATIC_QRIS: "QRIS Statis",
  MANUAL_TRANSFER: "Transfer Manual",
  CASH: "Tunai",
};

export const JOURNAL_STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  POSTED: { label: "Jurnal Terposting", tone: "success" },
  PRE_CUTOVER: { label: "Pra-Cutover", tone: "neutral" },
  REVERSAL: { label: "Pembalik", tone: "warning" },
};

export const CLEARING_AGING_META: Record<string, { label: string; tone: BadgeTone }> = {
  T0: { label: "Hari Ini (T+0)", tone: "info" },
  T1: { label: "1 Hari (T+1)", tone: "success" },
  T2: { label: "2 Hari (T+2)", tone: "warning" },
  GT_T2: { label: "> 2 Hari (>T+2)", tone: "danger" },
};

export function providerLabel(provider: string): string {
  return PROVIDER_LABELS[provider.trim().toUpperCase()] ?? provider;
}

export function itemKindMeta(kind: string): { label: string; tone: BadgeTone } {
  return ITEM_KIND_LABELS[kind.trim().toUpperCase()] ?? { label: kind, tone: "neutral" };
}

export function channelTypeLabel(channel: string): string {
  return CHANNEL_TYPE_LABELS[channel.trim().toUpperCase()] ?? channel;
}

export function settlementJournalStatusMeta(status: string): { label: string; tone: BadgeTone } {
  return JOURNAL_STATUS_META[status.trim().toUpperCase()] ?? { label: status, tone: "neutral" };
}

export function clearingAgingMeta(bucket: string): { label: string; tone: BadgeTone } {
  return CLEARING_AGING_META[bucket.trim().toUpperCase()] ?? { label: bucket, tone: "neutral" };
}

/** Exact scale-4 integer arithmetic using BigInt (zero floating-point drift). */
export function parseScale4(raw: string | null | undefined): bigint {
  const s = (raw ?? "").trim();
  if (!s) return 0n;
  const neg = s.startsWith("-");
  const clean = neg ? s.slice(1) : s.startsWith("+") ? s.slice(1) : s;
  if (!/^\d+(\.\d+)?$/.test(clean)) return 0n;
  const [intPart = "0", fracRaw = ""] = clean.split(".");
  const fracPart = (fracRaw + "0000").slice(0, 4);
  const val = BigInt(intPart) * 10000n + BigInt(fracPart);
  return neg ? -val : val;
}

export function formatScale4(val: bigint): string {
  const neg = val < 0n;
  const abs = neg ? -val : val;
  const intPart = abs / 10000n;
  const fracPart = abs % 10000n;
  if (fracPart === 0n) return `${neg ? "-" : ""}${intPart.toString()}`;
  const frac = fracPart.toString().padStart(4, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${intPart.toString()}.${frac}`;
}

export function addDecimalStrings(a: string, b: string): string {
  return formatScale4(parseScale4(a) + parseScale4(b));
}

export interface SettlementDraftItem {
  key: string;
  order_payment_id: string | null;
  order_no?: string | null;
  provider_ref?: string | null;
  item_kind: "PAYMENT" | "REFUND" | "CHARGEBACK" | "FEE_ADJUSTMENT";
  gross_amount: string;
  fee_amount: string;
  ppn_fee_amount: string;
  memo: string;
}

export interface SettlementPreviewLine {
  accountCode: string;
  label: string;
  debit: string;
  credit: string;
}

export interface SettlementPreviewResult {
  grossTotal: string;
  mdrTotal: string;
  ppnTotal: string;
  feeTotal: string;
  expectedNet: string;
  netReceived: string;
  variance: string;
  hasSignError: boolean;
  journalLines: SettlementPreviewLine[];
}

/**
 * Computes live BigInt scale-4 preview matching `craftelist-core` settlement rules.
 * Server remains strictly authoritative (`rust_decimal`).
 */
export function computeSettlementPreview(
  items: SettlementDraftItem[],
  netReceivedRaw: string,
): SettlementPreviewResult {
  let gross = 0n;
  let mdr = 0n;
  let ppn = 0n;
  let hasSignError = false;

  for (const it of items) {
    const g = parseScale4(it.gross_amount);
    const f = parseScale4(it.fee_amount);
    const p = parseScale4(it.ppn_fee_amount);
    if (f < 0n || p < 0n) hasSignError = true;
    if (it.item_kind === "PAYMENT" && g <= 0n) hasSignError = true;
    if ((it.item_kind === "REFUND" || it.item_kind === "CHARGEBACK") && g >= 0n) hasSignError = true;
    if (it.item_kind === "FEE_ADJUSTMENT" && g === 0n && f === 0n && p === 0n) hasSignError = true;
    gross += g;
    mdr += f;
    ppn += p;
  }

  const feeTotal = mdr + ppn;
  const expectedNet = gross - feeTotal;
  const netRec = parseScale4(netReceivedRaw);
  const variance = netRec - expectedNet;

  const journalLines: SettlementPreviewLine[] = [];
  if (netRec > 0n) {
    journalLines.push({ accountCode: "1100", label: "Kas & Bank Bisnis", debit: formatScale4(netRec), credit: "0" });
  } else if (netRec < 0n) {
    journalLines.push({ accountCode: "1100", label: "Kas & Bank Bisnis", debit: "0", credit: formatScale4(-netRec) });
  }
  if (feeTotal > 0n) {
    journalLines.push({ accountCode: "6400", label: "Beban Fee & PPN Gateway", debit: formatScale4(feeTotal), credit: "0" });
  }
  if (variance < 0n) {
    journalLines.push({ accountCode: "6410", label: "Selisih Rekonsiliasi Gateway", debit: formatScale4(-variance), credit: "0" });
  } else if (variance > 0n) {
    journalLines.push({ accountCode: "6410", label: "Selisih Rekonsiliasi Gateway", debit: "0", credit: formatScale4(variance) });
  }
  if (gross > 0n) {
    journalLines.push({ accountCode: "1110", label: "Clearing Gateway In-Transit", debit: "0", credit: formatScale4(gross) });
  } else if (gross < 0n) {
    journalLines.push({ accountCode: "1110", label: "Clearing Gateway In-Transit", debit: formatScale4(-gross), credit: "0" });
  }

  return {
    grossTotal: formatScale4(gross),
    mdrTotal: formatScale4(mdr),
    ppnTotal: formatScale4(ppn),
    feeTotal: formatScale4(feeTotal),
    expectedNet: formatScale4(expectedNet),
    netReceived: formatScale4(netRec),
    variance: formatScale4(variance),
    hasSignError,
    journalLines,
  };
}

export function fmtAxisShort(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${Math.round(v / 1_000)}rb`;
  return String(v);
}
