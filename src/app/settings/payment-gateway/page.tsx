import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

export default function PaymentGatewaySettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Payment Gateway (BYO)</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Konfigurasi Xendit/Midtrans terenkripsi AES-256-GCM dan rotasi webhook token (SHA-256).
          </p>
        </div>
        <StatusBadge label="PRD-F-12" tone="success" />
      </header>
      <SurfaceCard>
        <p className="font-mono text-xs text-[var(--text-muted)]">
          GET/PUT /api/v1/settings/payment-gateway · POST /api/v1/settings/payment-gateway/rotate-webhook-token
        </p>
      </SurfaceCard>
    </section>
  );
}
