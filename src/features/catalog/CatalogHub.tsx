"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CraftSlidingTabs,
  EmptyState,
  Maximize2,
  Minimize2,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { ProductSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import { useCatalogPermissions } from "@/hooks/useCatalogPermissions";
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

const ALLOWED_ROLES = new Set(["OWNER", "ADMIN_OUTLET", "KITCHEN_WAREHOUSE"]);

function parseTab(val: string | null): TabId {
  return val === "products" || val === "modifiers" ? val : "items";
}

export function CatalogHub() {
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const [tab, setTab] = useState<TabId>(() => parseTab(searchParams.get("tab")));
  const [isFullscreen, setIsFullscreen] = useState(false);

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

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const perms = useCatalogPermissions(auth);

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

  if (!perms.isLoading && perms.role && !ALLOWED_ROLES.has(perms.role) && !perms.canManageCatalog) {
    return (
      <SurfaceCard className="mx-auto max-w-lg space-y-3 p-6">
        <EmptyState
          title="Akses modul Katalog dibatasi"
          description="Peran akun Anda tidak memiliki izin membuka Bahan, Katalog & Modifier. Hubungi OWNER bila memerlukan akses melalui Pengaturan RBAC."
        />
        <Link href="/pos" className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Buka Web POS →
        </Link>
      </SurfaceCard>
    );
  }

  const primaryLinkClass =
    "inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-sm transition hover:bg-[var(--primary-hover)]";

  const headerAction = (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setIsFullscreen((v) => !v)}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
      >
        {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
        {isFullscreen ? "Keluar (Esc)" : "Layar Penuh"}
      </button>
      {perms.canManageCatalog ? (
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
        )
      ) : (
        <StatusBadge label="Mode Baca (RBAC)" tone="neutral" dot />
      )}
    </div>
  );

  return (
    <section className={isFullscreen ? "fixed inset-0 z-40 space-y-4 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "space-y-5"}>
      <PageHeader
        title="Bahan, Katalog & Modifier"
        subtitle="Kelola bahan baku, kemasan, produk + resep atomik, varian SKU, serta grup modifier terhubung stok."
        scopeBadge={<TenantScopeBadge />}
        actions={headerAction}
      />
      {!isFullscreen ? <ProductSubNav /> : null}
      <CraftSlidingTabs tabs={TABS} activeId={tab} ariaLabel="Navigasi katalog" onChange={selectTab} />
      <div key={tab} className="craft-tab-panel" role="tabpanel">
        {tab === "items" ? (
          <InventoryItemsTab auth={auth} canViewCosts={perms.canViewCosts} canManageCatalog={perms.canManageCatalog} />
        ) : null}
        {tab === "products" ? (
          <ProductsTab auth={auth} canViewCosts={perms.canViewCosts} canManageCatalog={perms.canManageCatalog} />
        ) : null}
        {tab === "modifiers" ? (
          <ModifiersTab auth={auth} canViewCosts={perms.canViewCosts} canManageCatalog={perms.canManageCatalog} />
        ) : null}
      </div>
    </section>
  );
}
