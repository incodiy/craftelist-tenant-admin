"use client";

import { useState, type FormEvent } from "react";
import { ActionButton, CraftDateInput, CraftSelect, DetailDrawer } from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { addDaysToIsoDate } from "@/lib/date-utils";

const WEEKDAYS = [
  { id: 1, label: "Sen" },
  { id: 2, label: "Sel" },
  { id: 3, label: "Rab" },
  { id: 4, label: "Kam" },
  { id: 5, label: "Jum" },
  { id: 6, label: "Sab" },
  { id: 7, label: "Min" },
];

export function PoQuotaBulkModal({
  open,
  outlets,
  defaultOutletId,
  todayIso,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean;
  outlets: Array<{ id: string; name: string }>;
  defaultOutletId: string;
  todayIso: string;
  busy: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    outlet_id: string;
    date_from: string;
    date_to: string;
    quota_limit: number;
    skip_weekdays: number[];
    overwrite_existing: boolean;
  }) => void;
}) {
  const [outletId, setOutletId] = useState(defaultOutletId);
  const [dateFrom, setDateFrom] = useState(todayIso);
  const [dateTo, setDateTo] = useState(() => addDaysToIsoDate(todayIso, 13));
  const [limit, setLimit] = useState("40");
  const [skipDays, setSkipDays] = useState<number[]>([]);
  const [overwrite, setOverwrite] = useState(false);

  const resolvedOutlet = outletId || defaultOutletId || outlets[0]?.id || "";

  function toggleWeekday(id: number) {
    setSkipDays((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!resolvedOutlet || !dateFrom || !dateTo) return;
    onSubmit({
      outlet_id: resolvedOutlet,
      date_from: dateFrom,
      date_to: dateTo,
      quota_limit: Math.max(0, Math.round(Number(limit || 0))),
      skip_weekdays: skipDays,
      overwrite_existing: overwrite,
    });
  }

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-md"
      title="Generator Massal Kuota PO"
      subtitle="Buat kapasitas harian PO otomatis hingga 90 hari ke depan."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <CraftSelect
          id="bulk-po-outlet"
          label="Outlet"
          value={resolvedOutlet}
          onChange={setOutletId}
          options={outlets.map((o) => ({ value: o.id, label: o.name }))}
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--text)]">Preset Rentang Cepat</span>
            <div className="flex gap-1">
              {[7, 14, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    setDateFrom(todayIso);
                    setDateTo(addDaysToIsoDate(todayIso, days - 1));
                  }}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[10px] font-semibold hover:border-[var(--primary)]"
                >
                  {days} Hari
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <CraftDateInput ariaLabel="Mulai tanggal" value={dateFrom} min={todayIso} allowClear={false} onChange={setDateFrom} />
            <CraftDateInput ariaLabel="Sampai tanggal" value={dateTo} min={dateFrom || todayIso} allowClear={false} onChange={setDateTo} />
          </div>
        </div>

        <label className="block space-y-1">
          <span className="font-semibold text-[var(--text)]">Batas Kuota Harian (Unit)</span>
          <FormattedNumberInput
            allowDecimal={false}
            required
            value={limit}
            onValueChange={setLimit}
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
          />
        </label>

        <div className="space-y-1.5">
          <span className="block font-semibold text-[var(--text)]">Lewati Hari Tutup Rutin</span>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((wd) => {
              const active = skipDays.includes(wd.id);
              return (
                <button
                  key={wd.id}
                  type="button"
                  onClick={() => toggleWeekday(wd.id)}
                  className={`min-h-8 rounded-lg border px-2.5 font-semibold transition ${
                    active
                      ? "border-[var(--danger)]/50 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  {wd.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[var(--text)]">
          <input
            type="checkbox"
            checked={overwrite}
            onChange={(e) => setOverwrite(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--primary)]"
          />
          Timpa jadwal eksisting (hanya jika batas baru ≥ terpakai)
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Batal
          </ActionButton>
          <ActionButton type="submit" disabled={busy || !resolvedOutlet}>
            {busy ? "Memproses..." : "Generate Kuota"}
          </ActionButton>
        </div>
      </form>
    </DetailDrawer>
  );
}
