"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { EmptyState, SurfaceCard } from "@craftelist/ui/primitives";
import { useTenantContextStore } from "@/stores/tenant-context";
import { InventoryItemsTab } from "./InventoryItemsTab";
import { ModifiersTab } from "./ModifiersTab";
import { ProductsTab } from "./ProductsTab";

type TabId = "items" | "products" | "modifiers";

const TABS: { id: TabId; label: string }[] = [
  { id: "items", label: "Bahan & Kemasan" },
  { id: "products", label: "Produk & Varian" },
  { id: "modifiers", label: "Modifier" },
];

export function CatalogHub() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const rawTab = searchParams.get("tab");
  const tab: TabId =
    rawTab === "products" || rawTab === "modifiers" ? rawTab : "items";

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk mengelola bahan, produk, dan modifier."
        />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const auth = { token: accessToken, tenantId: activeTenantId };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Bahan, Katalog &amp; Modifier</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Kelola bahan baku, kemasan, produk + resep atomik, varian SKU, serta grup modifier terhubung stok.
        </p>
      </div>
      <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => router.replace(`/catalog?tab=${t.id}`, { scroll: false })}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.id
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                : "text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "items" ? <InventoryItemsTab auth={auth} /> : null}
      {tab === "products" ? <ProductsTab auth={auth} /> : null}
      {tab === "modifiers" ? <ModifiersTab auth={auth} /> : null}
    </div>
  );
}
