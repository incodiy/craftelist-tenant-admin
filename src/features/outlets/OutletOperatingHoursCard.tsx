"use client";

import { Clock, InfoTooltip } from "@craftelist/ui/primitives";
import { DAYS_OF_WEEK, type DayKey, type OperatingHoursMap } from "./outlets-utils";

export function OutletOperatingHoursCard({
  value,
  disabled = false,
  onChange,
}: {
  value: OperatingHoursMap;
  disabled?: boolean;
  onChange: (next: OperatingHoursMap) => void;
}) {
  const updateDay = (key: DayKey, patch: Partial<OperatingHoursMap[DayKey]>) => {
    onChange({
      ...value,
      [key]: { ...value[key], ...patch },
    });
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[var(--text)]">Jam Operasional Harian</h3>
          <InfoTooltip
            title="Jam Operasional Publik"
            content="Ditampilkan di direktori publik & membantu pelanggan mengetahui jam buka/tutup setiap hari."
          />
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            const mon = value.mon;
            const next = { ...value };
            for (const { key } of DAYS_OF_WEEK) {
              next[key] = { ...mon };
            }
            onChange(next);
          }}
          className="text-[11px] font-semibold text-[var(--primary)] transition hover:underline disabled:opacity-40"
        >
          Samakan dengan Senin
        </button>
      </div>

      <div className="divide-y divide-[var(--border)]/60 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30">
        {DAYS_OF_WEEK.map(({ key, label }) => {
          const day = value[key];
          return (
            <div
              key={key}
              className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5"
            >
              <label className="flex min-w-[116px] cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--text)]">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={day.enabled}
                  onChange={(e) => updateDay(key, { enabled: e.target.checked })}
                  className="h-4 w-4 rounded border-[var(--border)] accent-[var(--primary)]"
                />
                <span>{label}</span>
              </label>

              {day.enabled ? (
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                  <input
                    type="time"
                    disabled={disabled}
                    aria-label={`Jam buka ${label}`}
                    value={day.open}
                    onChange={(e) => updateDay(key, { open: e.target.value })}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text)]"
                  />
                  <span className="text-[var(--text-muted)]">–</span>
                  <input
                    type="time"
                    disabled={disabled}
                    aria-label={`Jam tutup ${label}`}
                    value={day.close}
                    onChange={(e) => updateDay(key, { close: e.target.value })}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text)]"
                  />
                </div>
              ) : (
                <span className="text-[11px] font-medium text-[var(--text-muted)]">Tutup</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
