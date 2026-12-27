"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ActionButton, CraftSlidingTabs, EmptyState, SurfaceCard } from "@craftelist/ui/primitives";
import { StockSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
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
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk mengelola produksi batch dan shortage PO."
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

  return (
    <section className="space-y-5">
      <PageHeader
        title="Produksi Batch & Shortage Board"
        subtitle="Kelola siklus batch produksi FEFO, pencatatan gagal produksi (Actual Yield = 0), dan proyeksi bahan baku Pre-Order."
        actions={
          <>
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
          </>
        }
      />

      <StockSubNav />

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
    </section>
  );
}
