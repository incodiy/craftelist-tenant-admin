import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { ProductionHub } from "@/features/production/ProductionHub";

export default function ProductionPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-64 w-full" />}>
      <ProductionHub />
    </Suspense>
  );
}
