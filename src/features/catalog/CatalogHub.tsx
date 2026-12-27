"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CraftSlidingTabs, EmptyState, SurfaceCard } from "@craftelist/ui/primitives";
import { ProductSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import { useTenantContextStore } from "@/stores/tenant-context";
import { InventoryItemsTab } from "./InventoryItemsTab";
import { ModifiersTab } from "./ModifiersTab";
import { ProductsTab } from "./ProductsTab";

type TabId = "items" | "products" | "modifiers";

const TABS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: "items", label: "Bahan & Kemasan" },
  { id: "products", label: "Produk & Varian" },
  { id: "modifiers", label: "Modifier" },
];

function parseTab(val: string | null): TabId {
  return val === "products" || val === "modifiers" ? val : "items";
}

export function CatalogHub() {
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const [tab, setTab] = useState<TabId>(() => parseTab(searchParams.get("tab")));

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const onPopState = () => {
      setTab(parseTab(new URLSearchParams(window.location.search).get("tab")));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function selectTab(next: TabId) {
    if (next === tab) return;
    setTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  }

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
  const primaryLinkClass =
    "inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-sm transition hover:bg-[var(--primary-hover)]";

  const headerAction =
    tab === "items" ? (
      <Link href="/catalog/items/create" className={primaryLinkClass}>
        + Tambah Item
      </Link>
    ) : tab === "products" ? (
      <Link href="/catalog/products/create" className={primaryLinkClass}>
        + Tambah Produk + Resep
      </Link>
    ) : (
      <Link href="/catalog/modifiers/create" className={primaryLinkClass}>
        + Tambah Opsi Modifier
      </Link>
    );

  return (
    <section className="space-y-5">
      <PageHeader
        title="Bahan, Katalog & Modifier"
        subtitle="Kelola bahan baku, kemasan, produk + resep atomik, varian SKU, serta grup modifier terhubung stok."
        scopeBadge={<TenantScopeBadge />}
        actions={headerAction}
      />
      <ProductSubNav />
      <CraftSlidingTabs tabs={TABS} activeId={tab} ariaLabel="Navigasi katalog" onChange={selectTab} />
      <div key={tab} className="craft-tab-panel" role="tabpanel">
        {tab === "items" ? <InventoryItemsTab auth={auth} /> : null}
        {tab === "products" ? <ProductsTab auth={auth} /> : null}
        {tab === "modifiers" ? <ModifiersTab auth={auth} /> : null}
      </div>
    </section>
  );
}
