import { ShiftTemplateFormPage } from "@/features/hr/ShiftTemplateFormPage";

export default async function EditShiftTemplatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ShiftTemplateFormPage shiftId={id} />;
}
