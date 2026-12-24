import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { ImportWizard } from "@/features/import/ImportWizard";

export default function OnboardingImportPage() {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Wizard Impor CSV</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Validasi pratinjau baris sebelum commit massal ke database tenant.
          </p>
        </div>
        <StatusBadge label="Impor Massal" tone="info" dot />
      </header>
      <SurfaceCard>
        <ImportWizard />
      </SurfaceCard>
    </section>
  );
}
