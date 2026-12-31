"use client";

import { AlertTriangle, Calendar, StatusBadge } from "@craftelist/ui/primitives";
import type { PoQuotaCalendarDay } from "@/lib/f5-api";
import {
  formatWeekdayShort,
  getCalendarCellClass,
  getCalendarDayBadge,
  getCalendarDayUtilizationPct,
  WEEKDAY_OPTIONS,
} from "./poQuotaUtils";

export function PoQuotaCalendarGrid({
  days,
  todayIso,
  selectedDate,
  onSelectDay,
}: {
  days: PoQuotaCalendarDay[];
  todayIso: string;
  selectedDate: string | null;
  onSelectDay: (day: PoQuotaCalendarDay) => void;
}) {
  if (days.length === 0) return null;
  const leadingPad = Math.max(0, days[0].weekday - 1);

  return (
    <div className="space-y-2.5">
      <div className="hidden grid-cols-7 gap-2 px-1 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] md:grid">
        {WEEKDAY_OPTIONS.map((w) => (
          <span key={w.id}>{w.short}</span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-7">
        {Array.from({ length: leadingPad }).map((_, idx) => (
          <div key={`pad-${idx}`} className="hidden md:block" aria-hidden="true" />
        ))}
        {days.map((day) => {
          const badge = getCalendarDayBadge(day);
          const pct = getCalendarDayUtilizationPct(day);
          const used = day.quota_reserved + day.quota_confirmed;
          const isToday = day.date === todayIso;
          const barTone =
            day.is_closed || pct >= 100
              ? "bg-[var(--danger)]"
              : day.is_unlimited
                ? "bg-[var(--info)]"
                : pct >= 70
                  ? "bg-[var(--warning)]"
                  : "bg-[var(--success)]";

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDay(day)}
              className={getCalendarCellClass(day, selectedDate === day.date)}
            >
              <div className="flex items-start justify-between gap-1">
                <div>
                  <span className="font-mono text-xs font-bold text-[var(--text)] tabular-nums">
                    {day.date.slice(8)}
                  </span>
                  <span className="ml-1 text-[10px] text-[var(--text-muted)]">
                    {day.date.slice(5, 7)}
                  </span>
                  <span className="ml-1 text-[10px] text-[var(--text-muted)] md:hidden">
                    {formatWeekdayShort(day.weekday)}
                  </span>
                </div>
                {isToday ? (
                  <span className="rounded bg-[var(--primary)] px-1 py-0.5 text-[9px] font-bold text-[var(--on-primary)]">
                    Hari Ini
                  </span>
                ) : day.has_drift ? (
                  <span title="Selisih counter vs pesanan aktual" className="text-[var(--warning-fg)]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                ) : null}
              </div>

              <div className="my-1.5 space-y-1">
                <div className="flex items-baseline justify-between font-mono text-[11px] font-bold tabular-nums">
                  <span className="text-[var(--text)]">
                    {day.is_closed
                      ? "Tutup"
                      : day.is_unlimited
                        ? `${used} / ∞`
                        : `${used}/${day.quota_limit}`}
                  </span>
                  {!day.is_closed && !day.is_unlimited ? (
                    <span className="text-[10px] text-[var(--text-muted)]">{pct}%</span>
                  ) : null}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                  <div
                    className={`h-full rounded-full ${barTone}`}
                    style={{ width: `${day.is_unlimited && !day.is_closed ? 100 : pct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                {day.holiday_name ? (
                  <p
                    title={day.holiday_name}
                    className="flex items-center gap-1 truncate text-[10px] font-semibold text-[var(--danger-fg)]"
                  >
                    <Calendar className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{day.holiday_name}</span>
                  </p>
                ) : null}
                <div className="flex items-center justify-between gap-1">
                  <StatusBadge label={badge.label} tone={badge.tone} />
                  <span className="text-[9px] font-semibold uppercase text-[var(--text-muted)]">
                    {day.is_override ? "Kustom" : "Default"}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[10px] text-[var(--text-muted)]">
        <span>Garis tegas = override kustom DB</span>
        <span>Garis putus = mengikuti default outlet</span>
        <span>⚠ = selisih counter vs pesanan riil (perlu rekonsiliasi)</span>
      </div>
    </div>
  );
}
