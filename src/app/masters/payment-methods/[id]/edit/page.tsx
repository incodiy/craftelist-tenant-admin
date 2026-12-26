import { PaymentMethodFormPage } from "@/features/masters/PaymentMethodFormPage";

export default async function EditPaymentMethodPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PaymentMethodFormPage mode="edit" paymentMethodId={id} />;
}
