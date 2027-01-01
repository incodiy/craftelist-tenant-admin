import { ProductionBatchFormPage } from "@/features/production/ProductionBatchFormPage";

export default async function EditProductionBatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductionBatchFormPage editBatchId={id} />;
}
