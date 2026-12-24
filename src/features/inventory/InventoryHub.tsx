"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SurfaceCard } from "@craftelist/ui/primitives";
import { useTenantContextStore } from "@/stores/tenant-context";
import { AlertsTab } from "./AlertsTab";
import { InventoryLotsTab } from "./InventoryLotsTab";
import { PurchasesTab } from "./PurchasesTab";
import { StockOpnamesTab } from "./StockOpnamesTab";
import { StockTransfersTab } from "./StockTransfersTab";
import { SupplierPayablesTab } from "./SupplierPayablesTab";

type TabId = "purchases" | "payables" | "lots" | "opnames" | "transfers" | "alerts";

const TABS: { id: TabId; label: string }[] = [
  { id: "purchases", label: "Pembelian Bahan" },
  { id: "payables", label: "Hutang Supplier (TEMPO)" },
  { id: "lots", label: "Lot FEFO & Write-Off" },
  { id: "opnames", label: "Stock Opname & Waste" },
  { id: "transfers", label: "Transfer Antar-Outlet" },
  { id: "alerts", label: "Panel Alert (6 Kategori)" },
];

export function InventoryHub() {
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const [tab, setTab] = useState<TabId>("purchases");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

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
        <h1 className="text-2xl font-bold">Pembelian, Lot FEFO, Opname &amp; Transfer</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Catat pembelian Actual Lot Cost, kelola hutang TEMPO, stock opname &amp; analitik waste, mutasi FEFO antar-outlet, dan 6 kategori alert.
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
      {tab === "purchases" ? <PurchasesTab auth={auth} /> : null}
      {tab === "payables" ? <SupplierPayablesTab /> : null}
      {tab === "lots" ? <InventoryLotsTab auth={auth} /> : null}
      {tab === "opnames" ? <StockOpnamesTab /> : null}
      {tab === "transfers" ? <StockTransfersTab /> : null}
      {tab === "alerts" ? <AlertsTab auth={auth} /> : null}
    </div>
  );
}
