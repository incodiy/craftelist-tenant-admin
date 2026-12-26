import { SupplierFormPage } from "@/features/masters/SupplierFormPage";

export default async function EditSupplierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SupplierFormPage mode="edit" supplierId={id} />;
}
