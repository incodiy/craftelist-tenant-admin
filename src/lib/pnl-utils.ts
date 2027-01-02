import type { ProfitAndLossDto } from "./f7-api";
import type { TenantAuthOptions } from "./api-client";
import { createReportExport, downloadReportExportCsv } from "./exports-api";
export { fmtAxisShort } from "./gateway-recon-utils";

export type PnlPresetKey = "today" | "7d" | "30d" | "month" | "prev_month" | "quarter" | "year";

export const PNL_PRESETS: ReadonlyArray<{ key: PnlPresetKey; label: string }> = [
  { key: "today", label: "Hari Ini" },
  { key: "7d", label: "7 Hr" },
  { key: "30d", label: "30 Hr" },
  { key: "month", label: "Bulan Ini" },
  { key: "prev_month", label: "Bulan Lalu" },
  { key: "quarter", label: "3 Bln" },
  { key: "year", label: "Tahun Ini" },
];

export const PNL_CHANNEL_OPTIONS = [
  { value: "", label: "Semua Kanal" },
  { value: "WEB_POS", label: "Web POS" },
  { value: "STOREFRONT_WEB", label: "Storefront Web" },
  { value: "DESKTOP_POS", label: "Desktop POS" },
  { value: "MOBILE_POS", label: "Mobile POS" },
  { value: "CUSTOMER_APP", label: "Aplikasi Pelanggan" },
];

function parseIsoParts(iso: string): [number, number, number] {
  const [y, m, d] = iso.slice(0, 10).split("-").map((n) => Number(n));
  return [y || 2027, m || 1, d || 1];
}

function toIsoDate(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shiftDays(iso: string, delta: number): string {
  const [y, m, d] = parseIsoParts(iso);
  return toIsoDate(new Date(Date.UTC(y, m - 1, d + delta)));
}

/** Computes timezone-safe ISO date bounds relative to the tenant's `todayIso`. */
export function computePnlPresetRange(
  preset: PnlPresetKey,
  todayIso: string,
): { from: string; to: string } {
  const [y, m] = parseIsoParts(todayIso);
  switch (preset) {
    case "today":
      return { from: todayIso, to: todayIso };
    case "7d":
      return { from: shiftDays(todayIso, -6), to: todayIso };
    case "30d":
      return { from: shiftDays(todayIso, -29), to: todayIso };
    case "month":
      return { from: toIsoDate(new Date(Date.UTC(y, m - 1, 1))), to: todayIso };
    case "prev_month": {
      const first = new Date(Date.UTC(y, m - 2, 1));
      const last = new Date(Date.UTC(y, m - 1, 0));
      return { from: toIsoDate(first), to: toIsoDate(last) };
    }
    case "quarter":
      return { from: shiftDays(todayIso, -89), to: todayIso };
    case "year":
      return { from: toIsoDate(new Date(Date.UTC(y, 0, 1))), to: todayIso };
  }
}

export function formatPct(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined || raw === "") return "—";
  const n = Number(raw);
  if (!Number.isFinite(n)) return "—";
  return `${n.toLocaleString("id-ID", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
}

export function formatDeltaPct(raw: string | null | undefined): string {
  if (raw === null || raw === undefined || raw === "") return "Baru";
  const n = Number(raw);
  if (!Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toLocaleString("id-ID", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
}

export function computeRatioPct(part: string, base: string): string | null {
  const b = Number(base);
  const p = Number(part);
  if (!Number.isFinite(b) || !Number.isFinite(p) || b === 0) return null;
  return String((p / b) * 100);
}

export interface WaterfallDatum {
  label: string;
  base: number;
  delta: number;
  rawValue: number;
  kind: "start" | "plus" | "minus" | "subtotal" | "total";
  fill: string;
}

/** Builds floating-bar waterfall data for Recharts tracing Gross Revenue -> Net Profit. */
export function buildPnlWaterfallData(pnl: ProfitAndLossDto): WaterfallDatum[] {
  const n = (v: string) => Number(v) || 0;
  const rev = n(pnl.gross_revenue_completed);
  const ref = n(pnl.refund_contra_revenue);
  const cogs = n(pnl.direct_cogs_actual);
  const opex = n(pnl.business_operational_expense);
  const pay = n(pnl.payroll_expense);
  const waste = n(pnl.waste_spoilage_expense);
  const dep = n(pnl.depreciation_expense);
  const gw = n(pnl.gateway_fee_expense);
  const dp = n(pnl.dp_forfeit_other_income);
  const net = n(pnl.net_business_profit);

  const items: WaterfallDatum[] = [];
  let cursor = rev;
  items.push({ label: "Omzet", base: 0, delta: Math.max(0, rev), rawValue: rev, kind: "start", fill: "var(--info)" });

  const pushMinus = (label: string, val: number) => {
    if (val === 0) return;
    const next = cursor - val;
    items.push({
      label,
      base: Math.min(cursor, next),
      delta: Math.abs(val),
      rawValue: -val,
      kind: val >= 0 ? "minus" : "plus",
      fill: val >= 0 ? "var(--danger)" : "var(--success)",
    });
    cursor = next;
  };

  pushMinus("Retur", ref);
  pushMinus("COGS", cogs);
  items.push({ label: "L.Kotor", base: Math.min(0, cursor), delta: Math.abs(cursor), rawValue: cursor, kind: "subtotal", fill: "var(--success)" });
  pushMinus("OpEx", opex);
  pushMinus("Gaji", pay);
  pushMinus("Waste", waste);
  pushMinus("Susut", dep);
  pushMinus("Fee GW", gw);
  if (dp > 0) {
    items.push({ label: "DP Hgs", base: cursor, delta: dp, rawValue: dp, kind: "plus", fill: "var(--chart-teal)" });
    cursor += dp;
  }
  items.push({
    label: "L.Bersih",
    base: Math.min(0, net),
    delta: Math.abs(net),
    rawValue: net,
    kind: "total",
    fill: net >= 0 ? "var(--primary)" : "var(--danger)",
  });
  return items;
}

/** Triggers server-authoritative `PROFIT_AND_LOSS` export (`CSV`/`XLSX` direct download, `PDF` async queued). */
export async function exportPnlReport(
  params: { format: "CSV" | "XLSX" | "PDF"; date_from: string; date_to: string; outlet_id?: string },
  auth: TenantAuthOptions,
): Promise<{ message: string }> {
  const created = await createReportExport(
    {
      report_type: "PROFIT_AND_LOSS",
      export_format: params.format,
      date_from: params.date_from,
      date_to: params.date_to,
      outlet_id: params.outlet_id ?? null,
    },
    auth,
  );
  if (params.format === "PDF") {
    return { message: "Ekspor PDF Laba Rugi masuk antrean worker. Pantau & unduh di menu Pusat Ekspor." };
  }
  const { filename, blob } = await downloadReportExportCsv(
    created.data.id,
    auth,
    params.format.toLowerCase(),
  );
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objUrl);
  return { message: `Berkas ${params.format} Laporan Laba Rugi berhasil diunduh.` };
}
