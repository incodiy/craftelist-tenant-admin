import { EmptyState, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

export default function OutletsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Outlet & Lokasi GPS</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola cabang bakery, status buka/tutup, koordinat GPS, dan token QR.
          </p>
        </div>
        <StatusBadge label="PRD-F-01" tone="success" />
      </header>
      <SurfaceCard>
        <EmptyState
          title="Menunggu koneksi data outlet"
          description="Hubungkan sesi tenant aktif untuk memuat daftar outlet dari /api/v1/outlets."
        />
      </SurfaceCard>
    </section>
  );
}
