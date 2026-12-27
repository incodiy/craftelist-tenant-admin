"use client";

import { Check, ChevronDown, MapPin } from "@craftelist/ui/primitives";
import { useEffect, useRef, useState } from "react";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useOutletScopeLockStore } from "@/stores/outlet-scope-lock";

/**
 * Compact header switcher controlling the global `activeOutletId` filter across all
 * outlet-scoped pages (`null` = Semua Outlet aggregate, UUID = single branch).
 * Automatically disabled when a tenant-wide page mounts `<TenantScopeBadge />`.
 */
export function GlobalOutletSwitcher() {
  const { outlets, activeOutletId, activeOutlet, setActiveOutlet, isLoading, isError, refetch } =
    useActiveOutlet();
  const isLocked = useOutletScopeLockStore((s) => s.lockCount > 0);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isLocked && open) setOpen(false);
  }, [isLocked, open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (isLoading) {
    return (
      <span
        className="hidden h-8 w-36 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 md:inline-block"
        aria-hidden="true"
      />
    );
  }

  if (isError) {
    return (
      <button
        type="button"
        onClick={refetch}
        title="Gagal memuat daftar outlet — klik untuk coba lagi"
        className="hidden h-8 items-center gap-1.5 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 px-2.5 text-[11px] font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]/70 md:inline-flex"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Outlet gagal dimuat · Coba lagi
      </button>
    );
  }

  if (outlets.length === 0) return null;

  if (outlets.length === 1) {
    return (
      <span
        title={`Cabang aktif: ${outlets[0].name}`}
        className="hidden h-8 max-w-[200px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2.5 text-[11px] font-semibold text-[var(--text)] md:inline-flex"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
        <span className="truncate">{outlets[0].name}</span>
      </span>
    );
  }

  const label = isLocked
    ? `Semua Outlet (${outlets.length})`
    : activeOutlet
      ? activeOutlet.name
      : `Semua Outlet (${outlets.length})`;
  const isFiltered = !isLocked && Boolean(activeOutletId && activeOutlet);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        disabled={isLocked}
        aria-disabled={isLocked}
        onClick={() => {
          if (!isLocked) setOpen((v) => !v);
        }}
        aria-expanded={!isLocked && open}
        aria-haspopup="listbox"
        title={
          isLocked
            ? "Halaman ini menampilkan data tingkat tenant (berlaku semua cabang) — filter outlet dinonaktifkan."
            : "Filter cakupan outlet global lintas halaman"
        }
        className={`flex h-9 max-w-[210px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition ${
          isLocked
            ? "cursor-not-allowed border-[var(--border)] bg-[var(--surface-elevated)]/40 text-[var(--text-muted)] opacity-60"
            : isFiltered
              ? "border-[var(--primary)]/50 bg-[var(--primary)]/10 text-[var(--primary)]"
              : "border-[var(--border)] bg-[var(--surface-elevated)]/60 text-[var(--text)] hover:bg-[var(--surface-elevated)]"
        }`}
      >
        <MapPin
          className={`h-3.5 w-3.5 shrink-0 ${isFiltered ? "text-[var(--primary)]" : "text-[var(--text-muted)]"}`}
          aria-hidden="true"
        />
        <span className="truncate">{label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform ${!isLocked && open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {!isLocked && open ? (
        <div
          role="listbox"
          aria-label="Pilih cakupan outlet"
          className="absolute left-0 top-full z-50 mt-1.5 w-64 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-xl"
        >
          <button
            type="button"
            role="option"
            aria-selected={!activeOutletId}
            onClick={() => {
              setActiveOutlet(null);
              setOpen(false);
            }}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
              !activeOutletId
                ? "bg-[var(--primary)]/12 font-semibold text-[var(--primary)]"
                : "text-[var(--text)] hover:bg-[var(--surface-elevated)]"
            }`}
          >
            <div className="min-w-0">
              <p className="truncate">Semua Outlet ({outlets.length})</p>
              <p className="truncate text-[10px] font-normal text-[var(--text-muted)]">
                Ringkasan gabungan seluruh cabang
              </p>
            </div>
            {!activeOutletId ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
          </button>

          <div className="my-1 border-t border-[var(--border)]/70" />

          <div className="max-h-64 space-y-0.5 overflow-y-auto">
            {outlets.map((o) => {
              const selected = o.id === activeOutletId;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveOutlet(o.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    selected
                      ? "bg-[var(--primary)]/12 font-semibold text-[var(--primary)]"
                      : "text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate">{o.name}</p>
                    <p className="truncate font-mono text-[10px] font-normal text-[var(--text-muted)]">
                      {o.code}
                      {o.city ? ` · ${o.city}` : ""}
                    </p>
                  </div>
                  {selected ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
