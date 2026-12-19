import { TenantShell } from "@/components/TenantShell";
import { CatalogHub } from "@/features/catalog/CatalogHub";

export default function CatalogPage() {
  return (
    <TenantShell>
      <CatalogHub />
    </TenantShell>
  );
}
