import { DYNAMIC_MASTER_ENTITIES } from "@/lib/f1-registry";
import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

export default function MastersHubPage() {
  return (
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold">Master Data Dinamis</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Seluruh entitas referensi dikelola dari basis data per tenant (tanpa dropdown hardcoded).
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DYNAMIC_MASTER_ENTITIES.map((entity) => (
          <SurfaceCard key={entity.slug} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">{entity.label}</h2>
              <StatusBadge label="API CRUD" tone="info" />
            </div>
            <p className="text-xs text-[var(--text-muted)]">{entity.description}</p>
            <p className="font-mono text-xs text-[var(--accent-text)]">{entity.endpoint}</p>
          </SurfaceCard>
        ))}
      </div>
    </section>
  );
}
