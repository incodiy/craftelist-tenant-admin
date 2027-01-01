import { HppSimulatorPanel } from "@/features/hpp/HppSimulatorPanel";

export default async function HppSimulatorPage({
  searchParams,
}: {
  searchParams: Promise<{ recipeId?: string; outputItemId?: string; filter?: string }>;
}) {
  const params = await searchParams;
  return (
    <HppSimulatorPanel
      initialRecipeId={params.recipeId}
      initialOutputItemId={params.outputItemId}
      initialFilter={params.filter}
    />
  );
}
