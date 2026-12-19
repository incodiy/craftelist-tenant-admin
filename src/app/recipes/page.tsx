import { TenantShell } from "@/components/TenantShell";
import { RecipesManager } from "@/features/recipes/RecipesManager";

export default function RecipesPage() {
  return (
    <TenantShell>
      <RecipesManager />
    </TenantShell>
  );
}
