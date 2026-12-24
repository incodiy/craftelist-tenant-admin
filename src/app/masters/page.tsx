import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { MastersHub } from "@/features/masters/MastersHub";

export default function MastersPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">10 Dynamic Master Data</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola gudang, rak, kategori, satuan, konversi, pemasok, waste, metode bayar, kategori biaya, dan zona kirim.
          </p>
        </div>
        <StatusBadge label="Referensi Bisnis" tone="info" dot />
      </header>
      <SurfaceCard>
        <MastersHub />
      </SurfaceCard>
    </section>
  );
}
