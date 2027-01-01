import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { GatewayReconciliationHub } from "@/features/finance/GatewayReconciliationHub";

export default function FinanceReconciliationPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-64 w-full" />}>
      <GatewayReconciliationHub />
    </Suspense>
  );
}
