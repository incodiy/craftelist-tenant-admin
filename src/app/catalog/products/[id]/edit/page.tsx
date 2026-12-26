import { ProductEditPage } from "@/features/catalog/ProductEditPage";

export default async function EditProductRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductEditPage productId={id} />;
}
