"use client";

import Link from "next/link";
import { ActionButton, Check, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { RoleMeta } from "./staff-config";

export interface StaffQuotaInfo {
  plan_name: string;
  max_users: number;
  active_users: number;
}

export function StaffFormSidebar({
  mode,
  selectedRoleMeta,
  selectedOutletCount,
  quota,
  quotaError,
  isPending,
}: {
  mode: "create" | "edit";
  selectedRoleMeta: RoleMeta;
  selectedOutletCount: number;
  quota?: StaffQuotaInfo | null;
  quotaError: boolean;
  isPending: boolean;
}) {
  return (
    <aside className="space-y-4 lg:sticky lg:top-20">
      <SurfaceCard className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Hak Akses</h2>
          <StatusBadge label={selectedRoleMeta.label} tone={selectedRoleMeta.tone} dot />
        </div>
        <p className="text-xs text-[var(--text-muted)]">{selectedRoleMeta.description}</p>
        <ul className="space-y-1.5 text-xs text-[var(--text)]">
          {selectedRoleMeta.permissions.map((perm) => (
            <li key={perm} className="flex items-start gap-2">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success-fg)]" />
              <span>{perm}</span>
            </li>
          ))}
        </ul>

        <div className="space-y-1.5 border-t border-[var(--border)] pt-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Outlet Ditugaskan</span>
            <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
              {selectedOutletCount === 0 ? "Semua" : `${selectedOutletCount} cabang`}
            </span>
          </div>
          {quotaError ? (
            <p className="text-[11px] text-[var(--danger-fg)]">Gagal memuat kuota staf paket.</p>
          ) : quota ? (
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Kuota Staf ({quota.plan_name})</span>
              <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                {quota.active_users} / {quota.max_users === 0 ? "∞" : quota.max_users}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 pt-2">
          <ActionButton type="submit" disabled={isPending} className="min-h-10 w-full">
            {isPending
              ? "Menyimpan..."
              : mode === "create"
                ? "Tambah Anggota Staf"
                : "Simpan Perubahan"}
          </ActionButton>
          <Link
            href="/settings/staff"
            className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
          >
            Batal
          </Link>
        </div>
      </SurfaceCard>
    </aside>
  );
}
