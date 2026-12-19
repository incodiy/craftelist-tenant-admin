import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

export default function PrivacySettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Privasi & Kepatuhan UU PDP</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Ajukan ekspor data pribadi atau permintaan penghapusan akun (AC #4).
          </p>
        </div>
        <StatusBadge label="UU PDP" tone="warning" />
      </header>
      <SurfaceCard>
        <p className="text-sm text-[var(--text-muted)]">
          Endpoint aktif: <span className="font-mono">/api/v1/auth/me/export</span> ·{" "}
          <span className="font-mono">/api/v1/auth/me/delete-request</span>
        </p>
      </SurfaceCard>
    </section>
  );
}
