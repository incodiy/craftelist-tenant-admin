import { PayrollRunDetailPage } from "@/features/hr/PayrollRunDetailPage";

export default async function HrPayrollDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PayrollRunDetailPage runId={id} />;
}
