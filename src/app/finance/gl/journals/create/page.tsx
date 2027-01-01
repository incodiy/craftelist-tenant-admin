import { Suspense } from "react";
import { JournalCreatePage } from "@/features/finance/gl/JournalCreatePage";

export default function FinanceGlJournalCreateRoute() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Memuat formulir jurnal...</div>}>
      <JournalCreatePage />
    </Suspense>
  );
}
