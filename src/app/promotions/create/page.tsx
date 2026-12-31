import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { PromotionStudioPage } from "@/features/promotions/PromotionStudioPage";

export default function CreatePromotionPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-96 rounded-2xl" />}>
      <PromotionStudioPage />
    </Suspense>
  );
}
