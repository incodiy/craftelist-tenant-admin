import { ReportScheduleFormPage } from "@/features/import/ReportScheduleFormPage";

export default async function EditReportSchedulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReportScheduleFormPage scheduleId={id} />;
}
