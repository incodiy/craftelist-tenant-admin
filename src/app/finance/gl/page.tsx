import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { FinanceGlHub } from "@/features/finance/FinanceGlHub";

export default function FinanceGlPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-[420px] w-full rounded-2xl" />}>
      <FinanceGlHub />
    </Suspense>
  );
}
