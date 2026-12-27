import { RecurringExpenseFormPage } from "@/features/finance/RecurringExpenseFormPage";

export default async function EditRecurringExpensePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RecurringExpenseFormPage recurringId={id} />;
}
