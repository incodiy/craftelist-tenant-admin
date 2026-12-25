"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SurfaceCard } from "@craftelist/ui/primitives";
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const initial = searchParams.get("tab");
  const [tab, setTab] = useState<InventoryTabId>(isTabId(initial) ? initial : "purchases");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const param = searchParams.get("tab");
    if (isTabId(param) && param !== tab) {
      setTab(param);
    }
  }, [searchParams, tab]);

  function selectTab(next: InventoryTabId) {
    setTab(next);
    router.replace(`/inventory?tab=${next}`, { scroll: false });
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)]">
          Pembelian, Lot FEFO, Opname &amp; Transfer
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Kelola pembelian bahan aktual, hutang jatuh tempo supplier, lot FEFO, stock opname &amp; analitik waste, transfer antar-outlet, dan peringatan persediaan.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => selectTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.id
                ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-elevated)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "purchases" ? <PurchasesTab auth={auth} onNavigateTab={selectTab} /> : null}
      {tab === "payables" ? <SupplierPayablesTab /> : null}
      {tab === "lots" ? <InventoryLotsTab auth={auth} /> : null}
      {tab === "opnames" ? <StockOpnamesTab /> : null}
      {tab === "transfers" ? <StockTransfersTab /> : null}
      {tab === "alerts" ? <AlertsTab auth={auth} onNavigateTab={selectTab} /> : null}
    </div>
  );
}
