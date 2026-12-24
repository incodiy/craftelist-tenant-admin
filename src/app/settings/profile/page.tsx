import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { TenantProfileForm } from "@/features/settings/TenantProfileForm";

export default function TenantProfileSettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Profil Usaha &amp; Pajak</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Atur nama usaha, zona waktu, pajak PB1/PPN, dan service charge.
          </p>
        </div>
        <StatusBadge label="Profil Usaha" tone="success" dot />
      </header>
      <SurfaceCard>
        <TenantProfileForm />
      </SurfaceCard>
    </section>
  );
}
