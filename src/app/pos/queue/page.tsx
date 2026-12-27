import { Suspense } from "react";
import { QueueBoardView } from "@/features/pos/QueueBoardView";

export default function QueueBoardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--canvas)] p-6" />}>
      <QueueBoardView />
    </Suspense>
  );
}
