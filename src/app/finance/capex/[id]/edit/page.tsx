import { CapexFormPage } from "@/features/finance/CapexFormPage";

export default async function EditCapexPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CapexFormPage capexId={id} />;
}
