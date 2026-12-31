import { PromotionStudioPage } from "@/features/promotions/PromotionStudioPage";

export default async function EditPromotionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PromotionStudioPage promotionId={id} />;
}
