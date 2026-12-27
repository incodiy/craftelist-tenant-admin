import { PayrollComponentFormPage } from "@/features/hr/PayrollComponentFormPage";

export default async function EditPayrollComponentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PayrollComponentFormPage componentId={id} />;
}
