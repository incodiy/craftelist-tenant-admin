"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ActionButton, CraftDateInput, CraftSelect, DetailDrawer } from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { addDaysToIsoDate } from "@/lib/date-utils";
import { computeBulkPreview, WEEKDAY_OPTIONS } from "./poQuotaUtils";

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
    is_unlimited: boolean;
    skip_weekdays: number[];
    skip_mode: "CLOSE_AS_HOLIDAY" | "SKIP_WITHOUT_ROW";
    overwrite_existing: boolean;
  }) => void;
}) {
  const [outletId, setOutletId] = useState(defaultOutletId);
  const [dateFrom, setDateFrom] = useState(todayIso);
  const [dateTo, setDateTo] = useState(() => addDaysToIsoDate(todayIso, 13));
  const [limit, setLimit] = useState("40");
  const [isUnlimited, setIsUnlimited] = useState(false);
  const [skipDays, setSkipDays] = useState<number[]>([]);
  const [skipMode, setSkipMode] = useState<"CLOSE_AS_HOLIDAY" | "SKIP_WITHOUT_ROW">("CLOSE_AS_HOLIDAY");
  const [overwrite, setOverwrite] = useState(false);

  // Sync modal state whenever opened or outlet/timezone changes (fixes stale initial state P1-1)
  useEffect(() => {
    if (open) {
      setOutletId(defaultOutletId || outlets[0]?.id || "");
      setDateFrom(todayIso);
      setDateTo(addDaysToIsoDate(todayIso, 13));
    }
  }, [open, defaultOutletId, todayIso, outlets]);

  const resolvedOutlet = outletId || defaultOutletId || outlets[0]?.id || "";
  const preview = useMemo(() => computeBulkPreview(dateFrom, dateTo, skipDays), [dateFrom, dateTo, skipDays]);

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
      is_unlimited: isUnlimited,
      skip_weekdays: skipDays,
      skip_mode: skipMode,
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

        <label className="flex cursor-pointer items-center gap-2 text-[var(--text)]">
          <input type="checkbox" checked={isUnlimited} onChange={(e) => setIsUnlimited(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
          Set hari buka sebagai Kuota Tanpa Batas (∞)
        </label>

        {!isUnlimited ? (
          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text)]">Batas Kuota Harian (Unit, 0 = Tutup)</span>
            <FormattedNumberInput
              allowDecimal={false}
              required
              value={limit}
              onValueChange={setLimit}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
            />
          </label>
        ) : null}

        <div className="space-y-1.5">
          <span className="block font-semibold text-[var(--text)]">Hari Tutup Rutin</span>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAY_OPTIONS.map((wd) => {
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
                  {wd.short}
                </button>
              );
            })}
          </div>
          {skipDays.length > 0 ? (
            <CraftSelect
              id="bulk-skip-mode"
              label="Perlakuan Hari yang Dipilih"
              value={skipMode}
              onChange={(v) => setSkipMode(v as "CLOSE_AS_HOLIDAY" | "SKIP_WITHOUT_ROW")}
              options={[
                { value: "CLOSE_AS_HOLIDAY", label: "Tandai Libur / Tutup PO (is_closed = true)" },
                { value: "SKIP_WITHOUT_ROW", label: "Lewati saja (ikut default outlet)" },
              ]}
            />
          ) : null}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[var(--text)]">
          <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} className="h-4 w-4 rounded accent-[var(--primary)]" />
          Timpa jadwal eksisting (aman: hanya jika batas baru ≥ terpakai)
        </label>

        {preview.totalDays > 0 ? (
          <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 px-3 py-2 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
            Pratinjau: <strong className="text-[var(--text)]">{preview.openDays}</strong> hari buka ·{" "}
            <strong className="text-[var(--danger-fg)]">{preview.skipDays}</strong>{" "}
            {skipMode === "CLOSE_AS_HOLIDAY" ? "ditandai libur" : "dilewati"} (total {preview.totalDays} hari)
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-1">
          <ActionButton type="button" variant="secondary" onClick={onClose}>Batal</ActionButton>
          <ActionButton type="submit" disabled={busy || !resolvedOutlet}>
            {busy ? "Memproses..." : "Generate Kuota"}
          </ActionButton>
        </div>
      </form>
    </DetailDrawer>
  );
}
