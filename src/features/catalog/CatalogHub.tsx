"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SurfaceCard } from "@craftelist/ui/primitives";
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
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const [tab, setTab] = useState<TabId>("items");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan <Link href="/login" className="font-semibold text-[var(--primary)] underline">masuk terlebih dahulu</Link> untuk mengelola bahan, produk, dan modifier.
        </p>
      </SurfaceCard>
    );
  }

  const auth = { token: accessToken, tenantId: activeTenantId };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Bahan, Katalog & Modifier</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Kelola bahan baku, kemasan, produk + resep atomik, varian SKU, serta grup modifier terhubung stok.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.id
                ? "bg-[var(--primary)] text-white"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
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
