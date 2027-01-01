import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { ModifierFormPage } from "@/features/catalog/ModifierFormPage";

export default function CreateModifierPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-72 w-full" />}>
      <ModifierFormPage mode="create" />
    </Suspense>
  );
}
