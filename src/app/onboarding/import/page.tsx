import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { ImportWizard } from "@/features/import/ImportWizard";

export default function OnboardingImportPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-64 w-full" />}>
      <ImportWizard />
    </Suspense>
  );
}
