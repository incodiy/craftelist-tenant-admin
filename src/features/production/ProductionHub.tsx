"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ActionButton, CraftSlidingTabs, SurfaceCard } from "@craftelist/ui/primitives";
import { useTenantContextStore } from "@/stores/tenant-context";
import { ProductionBatchesTab } from "./ProductionBatchesTab";
import { ShortageBoardTab } from "./ShortageBoardTab";
import { UpcomingPoScheduleStrip } from "./UpcomingPoScheduleStrip";

export type ProductionTabId = "batches" | "shortages";

const TABS: { id: ProductionTabId; label: string }[] = [
  { id: "batches", label: "Batch Produksi Dapur" },
  { id: "shortages", label: "Shortage Board PO" },
];

function isTabId(val: string | null): val is ProductionTabId {
  return TABS.some((t) => t.id === val);
}

export function ProductionHub() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const initial = searchParams.get("tab");
  const [tab, setTab] = useState<ProductionTabId>(isTabId(initial) ? initial : "batches");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const onPopState = () => {
      const param = new URLSearchParams(window.location.search).get("tab");
      setTab(isTabId(param) ? param : "batches");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function selectTab(next: ProductionTabId) {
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
          untuk mengelola produksi batch dan shortage PO.
        </p>
      </SurfaceCard>
    );
  }

  const auth = { token: accessToken, tenantId: activeTenantId };
  const primaryLinkClass =
    "inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-sm transition hover:opacity-90";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text)]">
            Produksi Batch &amp; Shortage Board
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola siklus batch produksi FEFO, pencatatan gagal produksi (Actual Yield = 0), dan proyeksi bahan baku Pre-Order.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            variant="secondary"
            onClick={() => {
              void qc.invalidateQueries({ queryKey: ["tenant", "production-batches"] });
              void qc.invalidateQueries({ queryKey: ["tenant", "material-shortages"] });
            }}
          >
            Muat Ulang
          </ActionButton>
          <Link href="/production/batches/create" className={primaryLinkClass}>
            + Jadwalkan Batch
          </Link>
        </div>
      </div>

      <UpcomingPoScheduleStrip auth={auth} />

      <CraftSlidingTabs
        tabs={TABS}
        activeId={tab}
        ariaLabel="Modul Produksi"
        onChange={selectTab}
      />

      <div key={tab} className="craft-tab-panel" role="tabpanel">
        {tab === "batches" ? <ProductionBatchesTab auth={auth} /> : null}
        {tab === "shortages" ? <ShortageBoardTab auth={auth} /> : null}
      </div>
    </div>
  );
}
