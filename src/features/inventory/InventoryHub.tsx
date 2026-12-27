"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ActionButton, CraftSlidingTabs, EmptyState, SurfaceCard } from "@craftelist/ui/primitives";
import { StockSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { useTenantContextStore } from "@/stores/tenant-context";
import { AlertsTab } from "./AlertsTab";
import { InventoryLotsTab } from "./InventoryLotsTab";
import { PurchasesTab } from "./PurchasesTab";
import { StockOpnamesTab } from "./StockOpnamesTab";
import { StockTransfersTab } from "./StockTransfersTab";
import { SupplierPayablesTab } from "./SupplierPayablesTab";

export type InventoryTabId =
  | "purchases"
  | "payables"
  | "lots"
  | "opnames"
  | "transfers"
  | "alerts";

const TABS: { id: InventoryTabId; label: string }[] = [
  { id: "purchases", label: "Pembelian Bahan" },
  { id: "payables", label: "Hutang Supplier" },
  { id: "lots", label: "Lot FEFO & Write-Off" },
  { id: "opnames", label: "Stock Opname & Waste" },
  { id: "transfers", label: "Transfer Antar-Outlet" },
  { id: "alerts", label: "Peringatan Stok" },
];

function isTabId(val: string | null): val is InventoryTabId {
  return TABS.some((t) => t.id === val);
}

export function InventoryHub() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const initial = searchParams.get("tab");
  const [tab, setTab] = useState<InventoryTabId>(isTabId(initial) ? initial : "purchases");
  const canCreateTransfer = activeRole === "OWNER" || activeRole === "ADMIN_OUTLET";

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Keep browser Back/Forward synced without triggering Next.js RSC snap-back flicker
  useEffect(() => {
    const onPopState = () => {
      const param = new URLSearchParams(window.location.search).get("tab");
      setTab(isTabId(param) ? param : "purchases");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function selectTab(next: InventoryTabId) {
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
          description="Masuk terlebih dahulu untuk mengelola pembelian, hutang supplier, lot FEFO, opname, transfer, dan peringatan persediaan."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const auth = { token: accessToken, tenantId: activeTenantId };
  const primaryLinkClass =
    "inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-sm transition hover:opacity-90";

  const headerAction = (() => {
    if (tab === "purchases") {
      return (
        <Link href="/inventory/purchases/create" className={primaryLinkClass}>
          + Catat Pembelian
        </Link>
      );
    }
    if (tab === "opnames") {
      return (
        <Link href="/inventory/opnames/create" className={primaryLinkClass}>
          + Sesi Opname Baru
        </Link>
      );
    }
    if (tab === "transfers" && canCreateTransfer) {
      return (
        <Link href="/inventory/transfers/create" className={primaryLinkClass}>
          + Transfer Lot Baru
        </Link>
      );
    }
    if (tab === "alerts") {
      return (
        <ActionButton
          variant="secondary"
          onClick={() => {
            void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
            void qc.invalidateQueries({ queryKey: ["tenant", "notification-logs"] });
          }}
        >
          Muat Ulang
        </ActionButton>
      );
    }
    return null;
  })();

  return (
    <section className="space-y-5">
      <PageHeader
        title="Pembelian, Lot FEFO, Opname & Transfer"
        subtitle="Kelola pembelian bahan aktual, hutang jatuh tempo supplier, lot FEFO, stock opname & analitik waste, transfer antar-outlet, dan peringatan persediaan."
        actions={headerAction}
      />
      <StockSubNav />
      <CraftSlidingTabs
        tabs={TABS}
        activeId={tab}
        ariaLabel="Modul Persediaan"
        onChange={selectTab}
      />
      <div key={tab} className="craft-tab-panel" role="tabpanel">
        {tab === "purchases" ? <PurchasesTab auth={auth} onNavigateTab={selectTab} /> : null}
        {tab === "payables" ? <SupplierPayablesTab readOnlySummary /> : null}
        {tab === "lots" ? <InventoryLotsTab auth={auth} /> : null}
        {tab === "opnames" ? <StockOpnamesTab /> : null}
        {tab === "transfers" ? <StockTransfersTab /> : null}
        {tab === "alerts" ? <AlertsTab auth={auth} onNavigateTab={selectTab} /> : null}
      </div>
    </section>
  );
}
