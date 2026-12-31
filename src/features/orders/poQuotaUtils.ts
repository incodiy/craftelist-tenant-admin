import type { PoQuota, PoQuotaCalendarDay } from "@/lib/f5-api";

export const CALENDAR_RANGE_OPTIONS = [7, 14, 30, 60] as const;
export type CalendarRangeDays = (typeof CALENDAR_RANGE_OPTIONS)[number];

export const WEEKDAY_OPTIONS = [
  { id: 1, short: "Sen", label: "Senin" },
  { id: 2, short: "Sel", label: "Selasa" },
  { id: 3, short: "Rab", label: "Rabu" },
  { id: 4, short: "Kam", label: "Kamis" },
  { id: 5, short: "Jum", label: "Jumat" },
  { id: 6, short: "Sab", label: "Sabtu" },
  { id: 7, short: "Min", label: "Minggu" },
] as const;

export function formatWeekdayShort(weekday: number): string {
  return WEEKDAY_OPTIONS.find((w) => w.id === weekday)?.short ?? "";
}

export function formatWeekdayList(weekdays: number[] | undefined | null): string {
  if (!weekdays || weekdays.length === 0) return "Tidak ada";
  return [...weekdays]
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_OPTIONS.find((w) => w.id === d)?.short ?? String(d))
    .join(", ");
}

export function formatQuotaCapacityLabel(limit: number, isUnlimited: boolean, isClosed: boolean): string {
  if (isClosed) return "Libur";
  if (isUnlimited) return "∞ Tanpa Batas";
  if (limit <= 0) return "0 (Tutup)";
  return `${limit} unit`;
}

export function getCalendarDayUtilizationPct(day: PoQuotaCalendarDay): number {
  if (day.is_closed) return 100;
  if (day.is_unlimited || day.quota_limit <= 0) return day.quota_limit <= 0 && !day.is_unlimited ? 100 : 0;
  return Math.min(100, Math.round(((day.quota_reserved + day.quota_confirmed) / day.quota_limit) * 100));
}

export function getCalendarDayBadge(day: PoQuotaCalendarDay): {
  label: string;
  tone: "neutral" | "info" | "success" | "warning" | "danger";
} {
  if (day.is_closed) {
    if (day.closed_by_holiday) return { label: "Auto Libur", tone: "danger" };
    if (day.is_recurring_closed) return { label: "Tutup Rutin", tone: "danger" };
    return { label: "Libur", tone: "danger" };
  }
  if (day.status === "CUTOFF_PASSED") return { label: "Cut-off", tone: "warning" };
  if (day.is_unlimited) return { label: "∞ Bebas", tone: "info" };
  if (day.quota_limit <= 0 || day.quota_available <= 0) return { label: "Penuh", tone: "danger" };
  const pct = getCalendarDayUtilizationPct(day);
  if (pct >= 70) return { label: "Hampir Penuh", tone: "warning" };
  return { label: "Tersedia", tone: "success" };
}

export function getCalendarCellClass(day: PoQuotaCalendarDay, isSelected: boolean): string {
  const base = "group relative flex min-h-[96px] cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left transition";
  const ring = isSelected ? "ring-2 ring-[var(--primary)]" : "";
  if (day.is_closed) return `${base} ${ring} border-[var(--danger)]/35 bg-[var(--danger-bg)]/55 hover:border-[var(--danger)]/60`;
  if (day.is_unlimited) return `${base} ${ring} border-[var(--info)]/35 bg-[var(--info-bg)]/35 hover:border-[var(--info)]`;
  if (day.quota_limit <= 0 || day.quota_available <= 0) {
    return `${base} ${ring} border-[var(--danger)]/35 bg-[var(--danger-bg)]/30 hover:border-[var(--danger)]`;
  }
  if (getCalendarDayUtilizationPct(day) >= 70) {
    return `${base} ${ring} border-[var(--warning)]/40 bg-[var(--warning-bg)]/35 hover:border-[var(--warning)]`;
  }
  const style = day.is_override ? "border-solid border-[var(--border)] bg-[var(--surface)]" : "border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/30";
  return `${base} ${ring} ${style} hover:border-[var(--primary)]`;
}

export interface BulkPreviewSummary {
  totalDays: number;
  openDays: number;
  skipDays: number;
}

export function computeBulkPreview(dateFrom: string, dateTo: string, skipWeekdays: number[]): BulkPreviewSummary {
  if (!dateFrom || !dateTo || dateTo < dateFrom) return { totalDays: 0, openDays: 0, skipDays: 0 };
  const start = new Date(`${dateFrom}T00:00:00Z`);
  const end = new Date(`${dateTo}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return { totalDays: 0, openDays: 0, skipDays: 0 };
  let totalDays = 0;
  let skipDays = 0;
  const cur = new Date(start);
  while (cur <= end && totalDays <= 91) {
    const jsDay = cur.getUTCDay(); // 0=Sun..6=Sat
    const isoDay = jsDay === 0 ? 7 : jsDay;
    if (skipWeekdays.includes(isoDay)) skipDays += 1;
    totalDays += 1;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return { totalDays, openDays: Math.max(0, totalDays - skipDays), skipDays };
}

export type PoQuotaRowItem = PoQuota & { outlet_name: string } & Record<string, unknown>;

export function buildPoQuotaTableChips(rows: PoQuotaRowItem[]) {
  if (rows.length === 0) return [];
  const defs = [
    { id: "open", label_id: "Tersedia", label_en: "Available", fn: (r: PoQuotaRowItem) => !r.is_closed && !r.is_unlimited && r.quota_available > 0 && (r.quota_limit === 0 || (r.quota_reserved + r.quota_confirmed) / r.quota_limit < 0.7) },
    { id: "near", label_id: "Hampir Penuh", label_en: "Near Full", fn: (r: PoQuotaRowItem) => !r.is_closed && !r.is_unlimited && r.quota_available > 0 && r.quota_limit > 0 && (r.quota_reserved + r.quota_confirmed) / r.quota_limit >= 0.7 },
    { id: "full", label_id: "Penuh", label_en: "Full", fn: (r: PoQuotaRowItem) => !r.is_closed && !r.is_unlimited && (r.quota_limit <= 0 || r.quota_available <= 0) },
    { id: "unlimited", label_id: "Tanpa Batas", label_en: "Unlimited", fn: (r: PoQuotaRowItem) => !r.is_closed && r.is_unlimited },
    { id: "closed", label_id: "Libur / Tutup", label_en: "Closed", fn: (r: PoQuotaRowItem) => r.is_closed },
    { id: "has_orders", label_id: "Ada Pesanan", label_en: "Has Orders", fn: (r: PoQuotaRowItem) => r.quota_reserved + r.quota_confirmed > 0 },
  ];
  return [
    { id: "__all__", label_id: "Semua", label_en: "All", count: rows.length, filterFn: () => true },
    ...defs
      .map((d) => ({
        id: d.id,
        label_id: d.label_id,
        label_en: d.label_en,
        count: rows.filter(d.fn).length,
        filterFn: d.fn,
      }))
      .filter((c) => c.count > 0),
  ];
}
