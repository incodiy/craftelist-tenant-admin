import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { StaffManager } from "@/features/settings/StaffManager";

export default function StaffSettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Manajemen Staf &amp; RBAC</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola peran staf tenant dan proteksi OWNER aktif terakhir (HTTP 409).
          </p>
        </div>
        <StatusBadge label="Hak Akses Tim" tone="info" dot />
      </header>
      <SurfaceCard>
        <StaffManager />
      </SurfaceCard>
    </section>
  );
}
