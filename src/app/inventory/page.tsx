import { TenantShell } from "@/components/TenantShell";
import { InventoryHub } from "@/features/inventory/InventoryHub";

export default function InventoryPage() {
  return (
    <TenantShell>
      <InventoryHub />
    </TenantShell>
  );
}
