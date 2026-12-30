"use client";

import { useEffect, useState } from "react";
import {
  Search,
  StatusBadge,
  User,
  X,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listPosCustomers, type PosCustomerOption } from "@/lib/pos-api";

interface PosCustomerPickerProps {
  auth: TenantAuthOptions | null;
  value: PosCustomerOption | null;
  disabled?: boolean;
  onChange: (next: PosCustomerOption | null) => void;
}

export function PosCustomerPicker({
  auth,
  value,
  disabled = false,
  onChange,
}: PosCustomerPickerProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PosCustomerOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !auth) return;
    let cancelled = false;
    const t = setTimeout(() => {
      setLoading(true);
      setErr(null);
      listPosCustomers(auth, q)
        .then((res) => {
          if (!cancelled) setItems(res.data ?? []);
        })
        .catch((e) => {
          if (!cancelled) setErr(e instanceof Error ? e.message : "Gagal memuat pelanggan.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [open, auth, q]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/5 px-2.5 py-1.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <User className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
          <div className="min-w-0">
            <div className="truncate font-semibold text-[var(--text)]">{value.display_name}</div>
            <div className="truncate font-mono text-[10px] text-[var(--text-muted)]">
              {value.phone || value.email || "Tanpa kontak"} · {value.total_orders_count} order
            </div>
          </div>
        </div>
        {!disabled ? (
          <button
            type="button"
            aria-label="Lepas pelanggan"
            onClick={() => onChange(null)}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--danger-fg)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((p) => !p)}
        className="flex min-h-8 w-full items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/30 px-2.5 text-[11px] font-semibold text-[var(--text-muted)] transition hover:border-[var(--primary)] hover:text-[var(--text)] disabled:opacity-50"
      >
        <span className="inline-flex items-center gap-1.5">
          <Search className="h-3 w-3" /> Kaitkan Pelanggan (opsional · auto-fill WA struk)
        </span>
        <span className="text-[10px]">{open ? "Tutup" : "Pilih"}</span>
      </button>
      {open ? (
        <div className="mt-1.5 space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-lg">
          <input
            type="search"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, no. HP, atau email..."
            className="min-h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs"
          />
          {loading ? (
            <p className="px-1 py-2 text-[11px] text-[var(--text-muted)]">Mencari pelanggan...</p>
          ) : err ? (
            <p className="px-1 py-2 text-[11px] text-[var(--danger-fg)]">{err}</p>
          ) : items.length === 0 ? (
            <p className="px-1 py-2 text-[11px] text-[var(--text-muted)]">Tidak ada pelanggan ditemukan.</p>
          ) : (
            <div className="max-h-40 space-y-1 overflow-y-auto">
              {items.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onChange(c);
                    setOpen(false);
                    setQ("");
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-[var(--surface-elevated)]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[var(--text)]">{c.display_name}</div>
                    <div className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                      {c.phone || c.email || "—"}
                    </div>
                  </div>
                  {c.is_b2b ? <StatusBadge label="B2B" tone="info" /> : null}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
