"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ActionButton,
  CraftSlidingTabs,
  EmptyState,
  FeedbackBanner,
  Maximize2,
  Minimize2,
  RefreshCw,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { StockSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useProductionPermissions } from "@/hooks/useProductionPermissions";
import { getProductionBatchSummary } from "@/lib/f4-production-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { ProductionBatchesTab } from "./ProductionBatchesTab";
import { ShortageBoardTab } from "./ShortageBoardTab";
import { UpcomingPoScheduleStrip } from "./UpcomingPoScheduleStrip";

export type ProductionTabId = "batches" | "shortages";

function isTabId(val: string | null): val is ProductionTabId {
  return val === "batches" || val === "shortages";
}

export function ProductionHub() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const initial = searchParams.get("tab");
  const [tab, setTab] = useState<ProductionTabId>(isTabId(initial) ? initial : "batches");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFeedback, setRefreshFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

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

  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const ready = Boolean(accessToken && activeTenantId);
  const perms = useProductionPermissions(auth);

  const summaryQ = useQuery({
    queryKey: ["tenant", "production-batches-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getProductionBatchSummary(auth, outletIdParam),
    enabled: ready,
  });

  const tabs = useMemo(() => {
    const sum = summaryQ.data?.data;
    const activeCnt = sum ? sum.planned_count + sum.in_progress_count : null;
    return [
      {
        id: "batches" as ProductionTabId,
        label: activeCnt !== null ? `Batch Produksi Dapur (${activeCnt} aktif)` : "Batch Produksi Dapur",
      },
      { id: "shortages" as ProductionTabId, label: "Shortage Board PO" },
    ];
  }, [summaryQ.data]);

  function selectTab(next: ProductionTabId) {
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

  const primaryLinkClass =
    "inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-sm transition hover:opacity-90";

  async function handleRefreshAll() {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshFeedback(null);
    try {
      await Promise.all([
        qc.refetchQueries({ queryKey: ["tenant", "production-batches"], type: "active" }),
        qc.refetchQueries({ queryKey: ["tenant", "production-batches-summary"], type: "active" }),
        qc.refetchQueries({ queryKey: ["tenant", "material-shortages"], type: "active" }),
        qc.refetchQueries({ queryKey: ["tenant", "production-po-schedule"], type: "active" }),
        qc.refetchQueries({ queryKey: ["rbac-me"], type: "active" }),
      ]);
      const ts = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setRefreshFeedback({ kind: "success", text: `Data produksi & jadwal PO diperbarui (${ts}).` });
    } catch (err) {
      setRefreshFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memuat ulang data produksi.",
      });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section className={isFullscreen ? "min-h-screen space-y-4 bg-[var(--canvas)] p-4 sm:p-5" : "space-y-5"}>
      <PageHeader
        title="Produksi Batch & Shortage Board"
        subtitle="Kelola siklus batch produksi FEFO, pencatatan gagal produksi (Actual Yield = 0), dan proyeksi bahan baku Pre-Order."
        actions={
          <>
            <ActionButton
              variant="secondary"
              onClick={toggleFullscreen}
              title={isFullscreen ? "Keluar layar penuh (Esc)" : "Mode Layar Penuh Dapur / TV"}
            >
              {isFullscreen ? (
                <Minimize2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              )}
              {isFullscreen ? "Keluar (Esc)" : "Layar Penuh"}
            </ActionButton>
            <ActionButton
              variant="secondary"
              disabled={refreshing}
              onClick={() => void handleRefreshAll()}
            >
              <RefreshCw
                className={`mr-1.5 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {refreshing ? "Memuat..." : "Muat Ulang"}
            </ActionButton>
            {perms.canManageProduction ? (
              <Link href="/production/batches/create" className={primaryLinkClass}>
                + Jadwalkan Batch
              </Link>
            ) : null}
          </>
        }
      />

      <FeedbackBanner feedback={refreshFeedback} onDismiss={() => setRefreshFeedback(null)} />

      {!isFullscreen ? <StockSubNav /> : null}

      <UpcomingPoScheduleStrip auth={auth} />

      <CraftSlidingTabs
        tabs={tabs}
        activeId={tab}
        ariaLabel="Modul Produksi"
        onChange={selectTab}
      />

      <div key={tab} className="craft-tab-panel" role="tabpanel">
        {tab === "batches" ? (
          <ProductionBatchesTab auth={auth} perms={perms} summary={summaryQ.data?.data} />
        ) : null}
        {tab === "shortages" ? <ShortageBoardTab auth={auth} perms={perms} /> : null}
      </div>
    </section>
  );
}
