import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { PaymentGatewayPanel } from "@/features/settings/PaymentGatewayPanel";

export default function PaymentGatewaySettingsPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">BYO Payment Gateway</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Konfigurasi Xendit/Midtrans terenkripsi AES-256-GCM dan rotasi webhook token.
          </p>
        </div>
        <StatusBadge label="Pembayaran Otomatis" tone="info" dot />
      </header>
      <SurfaceCard>
        <PaymentGatewayPanel />
      </SurfaceCard>
    </section>
  );
}
