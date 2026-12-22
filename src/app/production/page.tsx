import { TenantShell } from "@/components/TenantShell";
import { ProductionHub } from "@/features/production/ProductionHub";

export default function ProductionPage() {
  return (
    <TenantShell>
      <ProductionHub />
    </TenantShell>
  );
}
