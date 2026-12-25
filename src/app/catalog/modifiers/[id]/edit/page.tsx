import { ModifierFormPage } from "@/features/catalog/ModifierFormPage";

export default async function EditModifierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ModifierFormPage mode="edit" modifierId={id} />;
}
