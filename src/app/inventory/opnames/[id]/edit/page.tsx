import { OpnameCreatePage } from "@/features/inventory/OpnameCreatePage";

export default async function EditOpnameRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OpnameCreatePage mode="edit" opnameId={id} />;
}
