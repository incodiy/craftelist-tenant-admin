import { Suspense } from "react";
import { CatalogHub } from "@/features/catalog/CatalogHub";

export default function CatalogPage() {
  return (
    <Suspense fallback={null}>
      <CatalogHub />
    </Suspense>
  );
}
