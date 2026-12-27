import { EmployeeFormPage } from "@/features/hr/EmployeeFormPage";

export default async function HrEmployeeEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EmployeeFormPage employeeId={id} />;
}
