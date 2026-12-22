"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SurfaceCard } from "@craftelist/ui/primitives";
import { useTenantContextStore } from "@/stores/tenant-context";
import { ProductionBatchesTab } from "./ProductionBatchesTab";
import { ShortageBoardTab } from "./ShortageBoardTab";

type TabId = "batches" | "shortages";

const TABS: { id: TabId; label: string }[] = [
  { id: "batches", label: "Batch Produksi Dapur" },
  { id: "shortages", label: "Shortage Board PO" },
];

export function ProductionHub() {
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const [tab, setTab] = useState<TabId>("batches");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan <Link href="/login" className="font-semibold text-[var(--primary)] underline">masuk terlebih dahulu</Link> untuk mengelola produksi batch dan shortage PO.
        </p>
      </SurfaceCard>
    );
  }

  const auth = { token: accessToken, tenantId: activeTenantId };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Produksi Batch & Shortage Board</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Kelola siklus batch produksi FEFO, pencatatan gagal produksi (Actual Yield = 0), dan proyeksi bahan PO.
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
      {tab === "batches" ? <ProductionBatchesTab auth={auth} /> : null}
      {tab === "shortages" ? <ShortageBoardTab auth={auth} /> : null}
    </div>
  );
}
