import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { PrivacyPanel } from "@/features/settings/PrivacyPanel";

export default function PrivacySettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Privasi &amp; Data (UU PDP)</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Ajukan ekspor data pribadi atau penghapusan akun sesuai ketentuan UU PDP.
          </p>
        </div>
        <StatusBadge label="UU PDP" tone="info" />
      </header>
      <SurfaceCard>
        <PrivacyPanel />
      </SurfaceCard>
    </section>
  );
}
