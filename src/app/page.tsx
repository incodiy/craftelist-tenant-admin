import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

export default function TenantHomePage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <SurfaceCard elevated className="space-y-3 p-6">
        <StatusBadge label="Tenant Admin" tone="success" />
        <h1 className="text-2xl font-bold">Craftelist Tenant Backoffice & Web POS</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Operasional master bahan, resep & HPP, produksi FEFO, pesanan/PO, dan kasir daring.
        </p>
      </SurfaceCard>
    </main>
  );
}
