"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ActionButton, DetailDrawer } from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { PoQuotaCalendar } from "@/lib/f5-api";
import { WEEKDAY_OPTIONS } from "./poQuotaUtils";

export function PoQuotaOutletRulesModal({
  open,
  calendar,
  busy,
  onClose,
  onSave,
}: {
  open: boolean;
  calendar: PoQuotaCalendar | undefined;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: {
    daily_po_quota: number;
    po_quota_unlimited: boolean;
    closed_weekdays: number[];
    auto_close_national_holidays: boolean;
  }) => void;
}) {
  const [dailyQuota, setDailyQuota] = useState("40");
  const [unlimited, setUnlimited] = useState(false);
  const [closedDays, setClosedDays] = useState<number[]>([]);
  const [autoHoliday, setAutoHoliday] = useState(false);

  useEffect(() => {
    if (open && calendar) {
      setDailyQuota(String(calendar.daily_po_quota));
      setUnlimited(Boolean(calendar.po_quota_unlimited));
      setClosedDays(calendar.closed_weekdays ?? []);
      setAutoHoliday(Boolean(calendar.auto_close_national_holidays));
    }
  }, [open, calendar]);

  function toggleDay(id: number) {
    setClosedDays((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      daily_po_quota: Math.max(0, Math.round(Number(dailyQuota || 0))),
      po_quota_unlimited: unlimited,
      closed_weekdays: closedDays,
      auto_close_national_holidays: autoHoliday,
    });
  }

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-md"
      title={`Aturan Default PO · ${calendar?.outlet_name ?? ""}`}
      subtitle="Berlaku otomatis untuk tanggal yang belum memiliki override kustom."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-2.5 font-semibold text-[var(--text)]">
          <input type="checkbox" checked={unlimited} onChange={(e) => setUnlimited(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
          Kuota Tanpa Batas (∞) — override batas angka harian
        </label>

        {!unlimited ? (
          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text)]">Kuota Harian Default (0 = Tutup)</span>
            <FormattedNumberInput
              allowDecimal={false}
              required
              value={dailyQuota}
              onValueChange={setDailyQuota}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
            />
          </label>
        ) : null}

        <div className="space-y-1.5">
          <span className="block font-semibold text-[var(--text)]">Tutup Rutin Mingguan (Lintas Tahun)</span>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAY_OPTIONS.map((w) => {
              const active = closedDays.includes(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => toggleDay(w.id)}
                  className={`min-h-8 rounded-lg border px-2.5 font-semibold transition ${
                    active
                      ? "border-[var(--danger)]/50 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  {w.short}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-2.5 text-[var(--text)]">
          <input type="checkbox" checked={autoHoliday} onChange={(e) => setAutoHoliday(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
          <span>
            <strong className="block">Tutup PO Otomatis Saat Libur Nasional</strong>
            <span className="text-[11px] text-[var(--text-muted)]">
              Membaca dinamis dari tabel libur nasional tahun berjalan. Nonaktifkan jika tetap menerima pesanan di hari besar.
            </span>
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <ActionButton type="button" variant="secondary" onClick={onClose}>Batal</ActionButton>
          <ActionButton type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan Aturan Outlet"}</ActionButton>
        </div>
      </form>
    </DetailDrawer>
  );
}
