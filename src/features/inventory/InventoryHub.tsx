"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ActionButton, SurfaceCard } from "@craftelist/ui/primitives";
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
      <SurfaceCard>
        <p className="text-sm">
          Silakan{" "}
          <Link href="/login" className="font-semibold text-[var(--primary)] underline">
            masuk terlebih dahulu
          </Link>{" "}
          untuk mengelola pembelian, hutang supplier, lot FEFO, opname, transfer, dan peringatan persediaan.
        </p>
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text)]">
            Pembelian, Lot FEFO, Opname &amp; Transfer
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola pembelian bahan aktual, hutang jatuh tempo supplier, lot FEFO, stock opname &amp; analitik waste, transfer antar-outlet, dan peringatan persediaan.
          </p>
        </div>
        {headerAction}
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Modul Persediaan">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(t.id)}
              className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-150 ${
                active
                  ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]/40 hover:bg-[var(--surface-elevated)]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div key={tab} className="craft-tab-panel" role="tabpanel">
        {tab === "purchases" ? <PurchasesTab auth={auth} onNavigateTab={selectTab} /> : null}
        {tab === "payables" ? <SupplierPayablesTab /> : null}
        {tab === "lots" ? <InventoryLotsTab auth={auth} /> : null}
        {tab === "opnames" ? <StockOpnamesTab /> : null}
        {tab === "transfers" ? <StockTransfersTab /> : null}
        {tab === "alerts" ? <AlertsTab auth={auth} onNavigateTab={selectTab} /> : null}
      </div>
    </div>
  );
}
