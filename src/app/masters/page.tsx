import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { MastersHub } from "@/features/masters/MastersHub";

export default function MastersPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-64 w-full" />}>
      <MastersHub />
    </Suspense>
  );
}
