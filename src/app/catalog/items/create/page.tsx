import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { InventoryItemFormPage } from "@/features/catalog/InventoryItemFormPage";

export default function CreateInventoryItemPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-80 w-full" />}>
      <InventoryItemFormPage mode="create" />
    </Suspense>
  );
}
