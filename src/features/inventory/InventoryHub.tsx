"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SurfaceCard } from "@craftelist/ui/primitives";
import { useTenantContextStore } from "@/stores/tenant-context";
import { AlertsTab } from "./AlertsTab";
import { InventoryLotsTab } from "./InventoryLotsTab";
import { PurchasesTab } from "./PurchasesTab";

type TabId = "purchases" | "lots" | "alerts";

const TABS: { id: TabId; label: string }[] = [
  { id: "purchases", label: "Pembelian Bahan" },
  { id: "lots", label: "Lot FEFO & Write-Off" },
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
          Silakan <Link href="/login" className="font-semibold text-[var(--primary)] underline">masuk terlebih dahulu</Link> untuk mengelola pembelian, lot FEFO, dan peringatan persediaan.
        </p>
      </SurfaceCard>
    );
  }

  const auth = { token: accessToken, tenantId: activeTenantId };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Pembelian, Lot FEFO & Alert</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Catat pembelian Actual Lot Cost, pantau urutan FEFO (0g == Rp 0), write-off lot fisik, dan cek 6 kategori alert.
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
      {tab === "lots" ? <InventoryLotsTab auth={auth} /> : null}
      {tab === "alerts" ? <AlertsTab auth={auth} /> : null}
    </div>
  );
}
