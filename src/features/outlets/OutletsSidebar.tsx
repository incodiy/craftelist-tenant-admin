"use client";

import {
  ContextualGuideBanner,
  ErrorState,
  StatCard,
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
}: {
  total: number;
  openCount: number;
  closedCount: number;
  dirCount: number;
  isLoading: boolean;
  quota: OutletSubscriptionQuota | null;
  quotaError: string | null;
  onRetryQuota: () => void;
}) {
  const quotaProgress =
    quota && quota.max_outlets > 0 && quota.max_outlets < 999
      ? Math.min(100, (quota.active_outlets / quota.max_outlets) * 100)
      : undefined;

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <StatCard
          label="Total Outlet"
          value={total}
          subtitle={
            quota
              ? getOutletQuotaLabel(quota.active_outlets, quota.max_outlets)
              : "Cabang terdaftar"
          }
          tone="neutral"
          loading={isLoading}
          progress={quotaProgress}
        />
        <StatCard
          label="Sedang Buka"
          value={openCount}
          subtitle="Menerima transaksi"
          tone="success"
          loading={isLoading}
          progress={total ? (openCount / total) * 100 : 0}
        />
        <StatCard
          label="Sedang Tutup"
          value={closedCount}
          subtitle="Sementara nonaktif"
          tone="warning"
          loading={isLoading}
          progress={total ? (closedCount / total) * 100 : 0}
        />
        <StatCard
          label="Direktori Publik"
          value={dirCount}
          subtitle="Tampil Ruang B"
          tone="info"
          loading={isLoading}
        />
      </div>

      {quotaError ? (
        <ErrorState
          message={`Kuota paket gagal dimuat: ${quotaError}`}
          onRetry={onRetryQuota}
        />
      ) : null}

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
