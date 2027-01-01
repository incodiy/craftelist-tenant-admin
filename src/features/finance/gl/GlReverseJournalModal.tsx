"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftDateInput,
  DetailDrawer,
} from "@craftelist/ui/primitives";
import type { JournalEntryDto } from "@/lib/finance-gl-api";

export function GlReverseJournalModal({
  entry,
  pending,
  defaultDate,
  onClose,
  onConfirm,
}: {
  entry: JournalEntryDto | null;
  pending: boolean;
  defaultDate: string;
  onClose: () => void;
  onConfirm: (id: string, reason: string, reversalDate: string | null) => void;
}) {
  const [reason, setReason] = useState("");
  const [revDate, setRevDate] = useState("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (entry) {
      setReason("");
      setRevDate(defaultDate);
      setErr(null);
    }
  }, [entry, defaultDate]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!entry) return;
    const clean = reason.trim();
    if (clean.length < 5) {
      setErr("Alasan pembalikan wajib minimal 5 karakter.");
      return;
    }
    setErr(null);
    onConfirm(entry.id, clean, revDate || null);
  };

  return (
    <DetailDrawer
      open={Boolean(entry)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={entry ? `Balik Jurnal ${entry.entry_no}` : "Balik Jurnal"}
      subtitle="Sistem bersifat append-only: jurnal asli ditandai Dibalik dan jurnal pembalik baru akan dibuat otomatis."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-3 text-xs text-[var(--text-muted)]">
          <p className="font-semibold text-[var(--text)]">{entry?.description}</p>
          <p className="mt-1 font-mono tabular-nums">Tanggal Asli: {entry?.entry_date}</p>
        </div>

        <label className="block space-y-1.5 text-xs font-semibold">
          <span>Alasan Pembalikan *</span>
          <textarea
            required
            minLength={5}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: Salah akun beban, akan dicatat ulang pada kategori utilitas."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
          />
          <span className="block text-[11px] font-normal text-[var(--text-muted)]">
            Minimal 5 karakter; tersimpan permanen di log audit dan header jurnal.
          </span>
        </label>

        <div className="space-y-1.5 text-xs font-semibold">
          <label htmlFor="rev-date" className="block">
            Tanggal Jurnal Pembalik (opsional)
          </label>
          <CraftDateInput id="rev-date" value={revDate} onChange={setRevDate} />
          <span className="block text-[11px] font-normal text-[var(--text-muted)]">
            Jika periode asli sudah CLOSED, jurnal pembalik otomatis diposting ke periode OPEN aktif.
          </span>
        </div>

        {err ? (
          <p className="rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger-fg)]">
            {err}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-1">
          <ActionButton type="button" variant="secondary" onClick={onClose} disabled={pending}>
            Batal
          </ActionButton>
          <ActionButton type="submit" disabled={pending || reason.trim().length < 5}>
            {pending ? "Memproses..." : "Buat Jurnal Pembalik"}
          </ActionButton>
        </div>
      </form>
    </DetailDrawer>
  );
}
