import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

export default function ProfileSettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Profil Bisnis & Pajak</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Nama bisnis, zona waktu, dan konfigurasi pajak PB1/PPN (bawaan 0%).
          </p>
        </div>
        <StatusBadge label="PRD-F-01" tone="info" />
      </header>
      <SurfaceCard>
        <p className="text-sm text-[var(--text-muted)]">
          Endpoint aktif: <span className="font-mono">/api/v1/tenant/profile</span>
        </p>
      </SurfaceCard>
    </section>
  );
}
