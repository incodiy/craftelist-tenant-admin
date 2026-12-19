import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

export default function BillingSettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Langganan & Kuota Paket</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Pantau kuota outlet/staf aktif, riwayat invoice, dan checkout langganan server-authoritative.
          </p>
        </div>
        <StatusBadge label="PRD-F-03" tone="info" />
      </header>
      <SurfaceCard>
        <p className="font-mono text-xs text-[var(--text-muted)]">
          GET /api/v1/billing/subscription · POST /api/v1/billing/checkout
        </p>
      </SurfaceCard>
    </section>
  );
}
