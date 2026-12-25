import { InventoryItemFormPage } from "@/features/catalog/InventoryItemFormPage";

export default async function EditInventoryItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InventoryItemFormPage mode="edit" itemId={id} />;
}
