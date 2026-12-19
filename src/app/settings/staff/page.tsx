import { TENANT_ROLE_LABELS } from "@/lib/f1-registry";
import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

export default function StaffSettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Staf & Kontrol Akses (RBAC)</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola 6 peran staf & penugasan outlet dengan perlindungan Owner aktif terakhir.
          </p>
        </div>
        <StatusBadge label="PRD-F-02" tone="success" />
      </header>
      <div className="flex flex-wrap gap-2">
        {Object.entries(TENANT_ROLE_LABELS).map(([code, label]) => (
          <SurfaceCard key={code} elevated className="px-3 py-2 text-xs font-semibold">
            {code} — {label}
          </SurfaceCard>
        ))}
      </div>
    </section>
  );
}
