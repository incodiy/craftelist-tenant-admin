"use client";

import { useState, type FormEvent } from "react";
import { ActionButton, Calendar, CraftDateInput, DetailDrawer, StatusBadge } from "@craftelist/ui/primitives";
import type { HolidayEntryInput, HolidayYearStatus } from "@/lib/f5-api";

export function PoQuotaHolidayModal({
  open,
  status,
  year,
  todayIso,
  busy,
  onClose,
  onSyncFeed,
  onImportEntries,
  onCloseUpcomingHolidays,
}: {
  open: boolean;
  status: HolidayYearStatus | undefined;
  year: number;
  todayIso: string;
  busy: boolean;
  onClose: () => void;
  onSyncFeed: () => void;
  onImportEntries: (entries: HolidayEntryInput[]) => void;
  onCloseUpcomingHolidays: (dates: string[]) => void;
}) {
  const [date, setDate] = useState(todayIso);
  const [name, setName] = useState("");

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!date || !name.trim()) return;
    onImportEntries([{ holiday_date: date, name: name.trim(), is_national: false }]);
    setName("");
  }

  const holidays = status?.holidays ?? [];
  const upcomingDates = holidays.filter((h) => h.holiday_date >= todayIso).map((h) => h.holiday_date);

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-lg"
      title={`Kalender Hari Libur ${year}`}
      subtitle="Terhubung langsung dengan tabel public_holidays (DRY dengan modul HR)."
    >
      <div className="space-y-4 text-xs">
        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-[var(--text)]">
                Deteksi Otomatis Libur Nasional ({year})
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {status?.feed_configured
                  ? "Feed server HOLIDAY_FEED_URL aktif. Klik untuk menarik jadwal terbaru."
                  : "HOLIDAY_FEED_URL belum diset di .env server — tambahkan libur manual di bawah atau konfigurasi feed di .env."}
              </p>
            </div>
            <ActionButton type="button" variant="secondary" disabled={busy} onClick={onSyncFeed}>
              Sinkron Otomatis
            </ActionButton>
          </div>
          {upcomingDates.length > 0 ? (
            <ActionButton
              type="button"
              variant="danger"
              disabled={busy}
              onClick={() => onCloseUpcomingHolidays(upcomingDates)}
              className="w-full"
            >
              Tutup PO di {upcomingDates.length} Hari Libur Mendatang
            </ActionButton>
          ) : null}
        </div>

        <form onSubmit={handleAdd} className="space-y-2 rounded-xl border border-[var(--border)] p-3">
          <p className="font-bold text-[var(--text)]">Tambah Libur Khusus / Nasional Tenant</p>
          <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
            <CraftDateInput ariaLabel="Tanggal libur" value={date} allowClear={false} onChange={setDate} />
            <input
              type="text"
              required
              placeholder="Mis. Libur Lebaran / Maintenance Oven"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
            />
          </div>
          <div className="flex justify-end">
            <ActionButton type="submit" disabled={busy || !date || !name.trim()}>
              {busy ? "Menyimpan..." : "+ Tambah ke Kalender Libur"}
            </ActionButton>
          </div>
        </form>

        <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
          {holidays.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-[var(--text-muted)]">
              Belum ada hari libur tercatat untuk tahun {year}.
            </p>
          ) : (
            holidays.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                  <span className="font-mono font-bold tabular-nums">{h.holiday_date}</span>
                  <span className="truncate text-[var(--text)]">{h.name}</span>
                </div>
                <StatusBadge label={h.is_tenant_custom ? "Tenant" : "Nasional"} tone={h.is_tenant_custom ? "info" : "warning"} />
              </div>
            ))
          )}
        </div>
      </div>
    </DetailDrawer>
  );
}
