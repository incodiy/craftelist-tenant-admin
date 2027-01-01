import { TransferCreatePage } from "@/features/inventory/TransferCreatePage";

export default async function EditTransferRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TransferCreatePage mode="edit" transferId={id} />;
}
