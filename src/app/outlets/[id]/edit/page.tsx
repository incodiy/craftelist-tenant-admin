import { OutletFormPage } from "@/features/outlets/OutletFormPage";

export default async function EditOutletPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OutletFormPage mode="edit" outletId={id} />;
}
