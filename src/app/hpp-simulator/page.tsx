import { TenantShell } from "@/components/TenantShell";
import { HppSimulatorPanel } from "@/features/hpp/HppSimulatorPanel";

export default async function HppSimulatorPage({
  searchParams,
}: {
  searchParams: Promise<{ recipeId?: string }>;
}) {
  const params = await searchParams;
  return (
    <TenantShell>
      <HppSimulatorPanel initialRecipeId={params.recipeId} />
    </TenantShell>
  );
}
