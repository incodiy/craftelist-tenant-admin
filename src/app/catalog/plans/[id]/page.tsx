import { ProductStudioPage } from "@/features/plans/ProductStudioPage";

export default async function EditProductPlanRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductStudioPage mode="edit" planId={id} />;
}
