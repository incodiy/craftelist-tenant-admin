import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { RecipeFormPage } from "@/features/recipes/RecipeFormPage";

export default function CreateRecipePage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-96 w-full" />}>
      <RecipeFormPage mode="create" />
    </Suspense>
  );
}
