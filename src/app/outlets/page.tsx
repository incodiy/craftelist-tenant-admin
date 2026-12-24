import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { OutletsManager } from "@/features/outlets/OutletsManager";

export default function OutletsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Outlet &amp; Lokasi GPS</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola cabang bakery, status buka/tutup, koordinat GPS, dan token QR.
          </p>
        </div>
        <StatusBadge label="Multi-Cabang" tone="success" dot />
      </header>
      <SurfaceCard>
        <OutletsManager />
      </SurfaceCard>
    </section>
  );
}
