"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ActionButton,
  CraftSlidingTabs,
  EmptyState,
  Maximize2,
  Minimize2,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { StockSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useInventoryPermissions } from "@/hooks/useInventoryPermissions";
import {
  getInventoryAlerts,
  getInventoryLotsSummary,
  getPurchasesSummary,
} from "@/lib/f4-api";
import {
  getStockOpnamesSummary,
  getStockTransfersSummary,
  getSupplierPayablesSummary,
} from "@/lib/f6a-api";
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

const TAB_DEFS: { id: InventoryTabId; label: string }[] = [
  { id: "purchases", label: "Pembelian Bahan" },
  { id: "payables", label: "Hutang Supplier" },
  { id: "lots", label: "Lot FEFO & Write-Off" },
  { id: "opnames", label: "Stock Opname & Waste" },
  { id: "transfers", label: "Transfer Antar-Outlet" },
  { id: "alerts", label: "Peringatan Stok" },
];

function isTabId(val: string | null): val is InventoryTabId {
  return TAB_DEFS.some((t) => t.id === val);
}

export function InventoryHub() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const initial = searchParams.get("tab");
  const [tab, setTab] = useState<InventoryTabId>(isTabId(initial) ? initial : "purchases");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const onPopState = () => {
      const param = new URLSearchParams(window.location.search).get("tab");
      setTab(isTabId(param) ? param : "purchases");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const ready = Boolean(accessToken && activeTenantId);
  const perms = useInventoryPermissions(auth);

  const poSumQ = useQuery({
    queryKey: ["tenant", "purchases-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getPurchasesSummary(auth, outletIdParam),
    enabled: ready,
  });
  const paySumQ = useQuery({
    queryKey: ["inventory", "payables-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getSupplierPayablesSummary(outletIdParam),
    enabled: ready && perms.canManagePayables,
  });
  const lotSumQ = useQuery({
    queryKey: ["tenant", "inventory-lots-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getInventoryLotsSummary(auth, outletIdParam),
    enabled: ready,
  });
  const opnSumQ = useQuery({
    queryKey: ["inventory", "opnames-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getStockOpnamesSummary(outletIdParam),
    enabled: ready,
  });
  const trfSumQ = useQuery({
    queryKey: ["inventory", "transfers-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getStockTransfersSummary(outletIdParam),
    enabled: ready,
  });
  const alertsQ = useQuery({
    queryKey: ["tenant", "inventory-alerts", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getInventoryAlerts(auth, outletIdParam),
    enabled: ready,
  });

  const tabs = useMemo(() => {
    const alertTotal =
      alertsQ.data?.data?.total_real_count ?? alertsQ.data?.data?.alerts?.length;
    const badgeMap: Partial<Record<InventoryTabId, number | undefined>> = {
      purchases: poSumQ.data?.data?.total_count,
      payables: perms.canManagePayables ? paySumQ.data?.data?.unpaid_count : undefined,
      lots: lotSumQ.data?.data?.active_lots,
      opnames: opnSumQ.data?.data?.draft_count,
      transfers: trfSumQ.data?.data
        ? trfSumQ.data.data.draft_count + trfSumQ.data.data.in_transit_count
        : undefined,
      alerts: alertTotal,
    };
    return TAB_DEFS.map((t) => ({
      ...t,
      badge: badgeMap[t.id],
    }));
  }, [
    poSumQ.data,
    paySumQ.data,
    lotSumQ.data,
    opnSumQ.data,
    trfSumQ.data,
    alertsQ.data,
    perms.canManagePayables,
  ]);

  function selectTab(next: InventoryTabId) {
    if (next === tab) return;
    setTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  }

  if (!ready) {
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

  const primaryLinkClass =
    "inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-sm transition hover:opacity-90";

  const tabAction = (() => {
    if (tab === "purchases" && perms.canManagePurchases) {
      return (
        <Link href="/inventory/purchases/create" className={primaryLinkClass}>
          + Catat Pembelian
        </Link>
      );
    }
    if (tab === "opnames" && perms.canManageOpname) {
      return (
        <Link href="/inventory/opnames/create" className={primaryLinkClass}>
          + Sesi Opname Baru
        </Link>
      );
    }
    if (tab === "transfers" && perms.canManageTransfer) {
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

  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggleFullscreen}
        aria-pressed={isFullscreen}
        className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
      >
        {isFullscreen ? (
          <>
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Keluar (Esc)</span>
          </>
        ) : (
          <>
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Layar Penuh</span>
          </>
        )}
      </button>
      {tabAction}
    </div>
  );

  const shellCls = isFullscreen
    ? "fixed inset-0 z-50 space-y-5 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6"
    : "space-y-5";

  return (
    <section className={shellCls}>
      <PageHeader
        title="Pembelian, Lot FEFO, Opname & Transfer"
        subtitle="Kelola pembelian bahan aktual, hutang jatuh tempo supplier, lot FEFO, stock opname & analitik waste, transfer antar-outlet, dan peringatan persediaan."
        actions={headerActions}
      />
      {!isFullscreen ? <StockSubNav /> : null}
      <CraftSlidingTabs
        tabs={tabs}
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
