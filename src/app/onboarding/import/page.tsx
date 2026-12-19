import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

export default function OnboardingImportPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Impor Data Awal (CSV/XLSX)</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Alur aman 2 tahap: PREVIEW_READY (validasi baris) lalu COMMITTED atomik.
          </p>
        </div>
        <StatusBadge label="PRD-F-23" tone="warning" />
      </header>
      <SurfaceCard className="space-y-2">
        <p className="text-sm font-semibold">Jenis data yang didukung</p>
        <p className="font-mono text-xs text-[var(--text-muted)]">
          MATERIALS · SUPPLIERS · CATEGORIES · UNITS · WAREHOUSES
        </p>
      </SurfaceCard>
    </section>
  );
}
