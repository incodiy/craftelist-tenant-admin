import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { ProductCreatePage } from "@/features/catalog/ProductCreatePage";

export default function CreateProductPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-80 w-full" />}>
      <ProductCreatePage />
    </Suspense>
  );
}
