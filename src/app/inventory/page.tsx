import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { InventoryHub } from "@/features/inventory/InventoryHub";

export default function InventoryPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-64 w-full" />}>
      <InventoryHub />
    </Suspense>
  );
}
