import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { BillingPanel } from "@/features/settings/BillingPanel";

export default function BillingSettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Langganan &amp; Tagihan SaaS</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Pantau kuota outlet/staf aktif dan buat invoice perpanjangan langganan.
          </p>
        </div>
        <StatusBadge label="Langganan" tone="info" dot />
      </header>
      <SurfaceCard>
        <BillingPanel />
      </SurfaceCard>
    </section>
  );
}
