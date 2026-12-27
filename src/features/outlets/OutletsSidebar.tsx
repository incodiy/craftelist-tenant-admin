"use client";

import Link from "next/link";
import {
  ActionButton,
  ContextualGuideBanner,
  ErrorState,
  Plus,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { OutletSubscriptionQuota } from "@/lib/outlets-api";
import { getOutletQuotaLabel } from "./outlets-utils";

export function OutletsSidebar({
  total,
  openCount,
  closedCount,
  dirCount,
  isLoading,
  quota,
  quotaError,
  onRetryQuota,
  canManage,
  onCreateOutlet,
}: {
  total: number;
  openCount: number;
  closedCount: number;
  dirCount: number;
  isLoading: boolean;
  quota: OutletSubscriptionQuota | null;
  quotaError: string | null;
  onRetryQuota: () => void;
  canManage?: boolean;
  onCreateOutlet?: () => void;
}) {
  const openPct = total > 0 ? Math.round((openCount / total) * 100) : 0;
  const quotaPct =
    quota && quota.max_outlets > 0 && quota.max_outlets < 999
      ? Math.min(100, Math.round((quota.active_outlets / quota.max_outlets) * 100))
      : openPct;

  return (
    <>
      <SurfaceCard className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-3">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
            Ringkasan Outlet &amp; Kuota
          </h2>
          <StatusBadge label={`${openPct}% Buka`} tone={openCount > 0 ? "success" : "neutral"} />
        </div>

        <dl className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Total Cabang</dt>
            <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
              {isLoading ? "—" : total}
            </dd>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Sedang Buka</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--success-fg)]">
                {isLoading ? "—" : openCount}
              </dd>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
              <div
                className="h-full rounded-full bg-[var(--success)] transition-all"
                style={{ width: `${openPct}%` }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Sedang Tutup</dt>
            <dd className="font-mono font-bold tabular-nums text-[var(--warning-fg)]">
              {isLoading ? "—" : closedCount}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Direktori Publik (Ruang B)</dt>
            <dd className="font-mono font-bold tabular-nums text-[var(--info-fg)]">
              {isLoading ? "—" : dirCount}
            </dd>
          </div>
          {quota ? (
            <div className="space-y-1 border-t border-[var(--border)]/70 pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Kuota Outlet Paket</dt>
                <dd className="font-mono font-semibold tabular-nums text-[var(--text)]">
                  {getOutletQuotaLabel(quota.active_outlets, quota.max_outlets)}
                </dd>
              </div>
              {quota.max_outlets > 0 && quota.max_outlets < 999 ? (
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                  <div
                    className="h-full rounded-full bg-[var(--info)] transition-all"
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              ) : null}
              <Link href="/settings/billing" className="inline-block font-semibold text-[var(--primary)] hover:underline">
                Kelola Kuota Paket →
              </Link>
            </div>
          ) : null}
        </dl>

        {quotaError ? (
          <ErrorState
            message={`Kuota paket gagal dimuat: ${quotaError}`}
            onRetry={onRetryQuota}
          />
        ) : null}

        {canManage && onCreateOutlet ? (
          <ActionButton onClick={onCreateOutlet} className="min-h-10 w-full justify-center gap-1.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Outlet Baru
          </ActionButton>
        ) : null}
      </SurfaceCard>

      <ContextualGuideBanner
        compact
        storageKey="outlets-hub"
        title="Panduan Outlet & Lokasi GPS"
        summary="Setiap cabang mengelola stok FEFO, shift kasir, kuota pre-order, dan token QR terpisah."
        items={[
          {
            term: "Koordinat GPS",
            description:
              "Digunakan untuk menghitung jarak terdekat pada direktori publik & navigasi Google Maps.",
          },
          {
            term: "Ruang A vs Ruang B",
            description:
              "Privat (Ruang A) menjaga storefront brand steril. Aktifkan Direktori Publik (Ruang B) hanya bila ingin ditemukan pelanggan baru.",
          },
          {
            term: "Proteksi Hapus Cabang",
            description:
              "Outlet dengan shift kasir OPEN atau pesanan/PO aktif tidak dapat dihapus demi menjaga integritas buku besar.",
          },
        ]}
      />
    </>
  );
}
