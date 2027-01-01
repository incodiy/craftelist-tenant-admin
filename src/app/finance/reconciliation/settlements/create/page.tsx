import { Suspense } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";
import { SettlementCreatePage } from "@/features/finance/reconciliation/SettlementCreatePage";

export default function NewGatewaySettlementPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-64 w-full" />}>
      <SettlementCreatePage />
    </Suspense>
  );
}
