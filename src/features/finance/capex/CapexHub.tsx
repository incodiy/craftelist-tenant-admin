"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ActionButton,
  ContextualGuideBanner,
  CraftSlidingTabs,
  ErrorState,
  formatIdr,
  InfoTooltip,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  StatCard,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useCapexPermissions } from "@/hooks/useCapexPermissions";
import { useFullscreen } from "@/hooks/useFullscreen";
import { getCapexSummary, listCapexCategories } from "@/lib/capex-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { CapexCategoriesPanel } from "./CapexCategoriesPanel";
import { CapexCharts } from "./CapexCharts";
import { CapexDepreciationPanel } from "./CapexDepreciationPanel";
import { CapexDetailDrawer, CapexDisposeModal, CapexStatusModal } from "./CapexDrawers";
import { CapexListPanel } from "./CapexListPanel";
import type { CapexAssetDto } from "@/lib/capex-api";

type CapexTabKey = "overview" | "assets" | "depreciation" | "categories";

export function CapexHub() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const { isFullscreen, toggleFullscreen } = useFullscreen({
    nativeOnly: true,
    exitOnUnmount: false,
  });

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const perms = useCapexPermissions(auth);

  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState<CapexTabKey>(
    initialTab === "assets" || initialTab === "depreciation" || initialTab === "categories"
      ? initialTab
      : "overview",
  );
  const [categoryFilter, setCategoryFilter] = useState("");
  const [detailAsset, setDetailAsset] = useState<CapexAssetDto | null>(null);
  const [statusTarget, setStatusTarget] = useState<CapexAssetDto | null>(null);
  const [disposeTarget, setDisposeTarget] = useState<CapexAssetDto | null>(null);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);
  const [refreshing, setRefreshing] = useState(false);

  const summaryQ = useQuery({
    queryKey: ["finance", "capex-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getCapexSummary(auth, outletIdParam),
    enabled: Boolean(accessToken && activeTenantId && perms.canViewCapex),
  });
  const catQ = useQuery({
    queryKey: ["finance", "capex-categories", activeTenantId],
    queryFn: () => listCapexCategories(auth, true),
    enabled: Boolean(accessToken && activeTenantId && perms.canViewCapex),
  });

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setFeedback(null);
    try {
      await Promise.all([
        qc.refetchQueries({ queryKey: ["finance", "capex-summary"], type: "active" }, { throwOnError: true }),
        qc.refetchQueries({ queryKey: ["finance", "capex"], type: "active" }, { throwOnError: true }),
        qc.refetchQueries({ queryKey: ["finance", "capex-categories"], type: "active" }, { throwOnError: true }),
        qc.refetchQueries({ queryKey: ["finance", "capex-dep-preview"], type: "active" }, { throwOnError: true }),
        qc.refetchQueries({ queryKey: ["fin-gl", "dep"], type: "active" }, { throwOnError: true }),
        qc.refetchQueries({ queryKey: ["rbac-me"], type: "active" }, { throwOnError: true }),
      ]);
      const ts = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setFeedback({ kind: "success", text: `Data CapEx & ROI diperbarui (${ts}).` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memuat ulang data CapEx & ROI.",
      });
    } finally {
      setRefreshing(false);
    }
  }

  if (!perms.isLoading && !perms.canViewCapex) {
    return (
      <SurfaceCard className="p-6 text-center text-sm text-[var(--text-muted)]">
        Akun Anda tidak memiliki izin <code>finance.view_capex</code>. Hubungi OWNER untuk mengatur akses di Pengaturan Staf.
      </SurfaceCard>
    );
  }

  const s = summaryQ.data?.data;
  const categories = catQ.data?.data ?? [];

  return (
    <div className={isFullscreen ? "space-y-4 p-4" : "space-y-5"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CraftSlidingTabs<CapexTabKey>
          activeId={tab}
          ariaLabel="Tab CapEx dan ROI"
          onChange={setTab}
          tabs={[
            { id: "overview", label: "Ringkasan & ROI" },
            { id: "assets", label: `Daftar Aset${s ? ` (${s.total_active_assets})` : ""}` },
            { id: "depreciation", label: "Penyusutan & GL" },
            { id: "categories", label: `Kategori (${categories.length})` },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton variant="secondary" onClick={() => void handleRefresh()} disabled={refreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            {refreshing ? "Memuat..." : "Muat Ulang"}
          </ActionButton>
          <ActionButton variant="secondary" onClick={toggleFullscreen}>
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {isFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
          </ActionButton>
          {perms.canManageCapex ? (
            <Link
              href="/finance/capex/create"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] shadow-sm transition hover:bg-[var(--primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" /> Catat Aset CapEx
            </Link>
          ) : null}
        </div>
      </div>

      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <ContextualGuideBanner
        storageKey="capex-roi-hub"
        title="Cara Kerja CapEx, ROI Proporsional & Penyusutan GL"
        summary="Pembelian aset dicatat terpisah dari beban P&L (CAPEX_OUT). Laba bersih portofolio dibagi proporsional menurut bobot nilai perolehan tiap aset aktif agar bebas double-counting."
        defaultOpen={false}
        compact
        items={[
          { term: "Pra-Cutover vs CAPEX_OUT", description: "16 aset historis BROCIT berstatus Pra-Cutover (tidak memotong kas berjalan). Aset baru otomatis membuat entri kas keluar CAPEX_OUT." },
          { term: "Penyusutan Garis Lurus", description: "Dihitung exact per bulan berhenti pada nilai residu. Jurnal GL Dr 6300 / Cr 1510 diposting saat tombol Jalankan Penyusutan ditekan (Finance FULL)." },
        ]}
      />

      {catQ.isError ? <ErrorState message={catQ.error.message} onRetry={() => void catQ.refetch()} /> : null}

      {tab === "overview" ? (
        summaryQ.isError ? (
          <ErrorState message={summaryQ.error.message} onRetry={() => void summaryQ.refetch()} />
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Total Investasi Aktif"
                value={s ? formatIdr(s.total_acquisition_cost) : "—"}
                subtitle={s ? `${s.count_active} aktif · ${s.count_maintenance} perawatan · ${s.count_pre_cutover} pra-cutover` : "Memuat..."}
                tone="primary"
              />
              <StatCard
                label="Nilai Buku Bersih (NBV)"
                value={s ? formatIdr(s.net_book_value_total) : "—"}
                subtitle={s ? `Akumulasi susut GL: ${formatIdr(s.accumulated_depreciation_total)}` : "Memuat..."}
                tone="info"
              />
              <StatCard
                label="ROI Portofolio (Bebas Double-Count)"
                value={s ? `${s.portfolio_payback_pct}%` : "—"}
                subtitle={s ? `Laba ${formatIdr(s.portfolio_net_profit)} · Sisa ${formatIdr(s.portfolio_remaining_to_payback)}` : "Memuat..."}
                tone={s?.portfolio_is_paid_back ? "success" : "warning"}
              />
              <StatCard
                label="Laju Susut Bulanan"
                value={s ? formatIdr(s.monthly_depreciation_run_rate) : "—"}
                subtitle={s ? `${s.count_fully_depreciated} habis susut · ${s.count_disposed} dilepas` : "Memuat..."}
                tone="neutral"
              />
            </div>

            {s ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 px-4 py-2.5 text-xs text-[var(--text-muted)]">
                <div className="flex items-center gap-2">
                  <InfoTooltip
                    title="Sumber Periode ROI Portofolio"
                    content="Total laba bersih bisnis/outlet dihitung sekali dari tanggal pembelian aset aktif paling awal hingga hari ini agar tidak terjadi klaim ganda antar aset."
                  />
                  <span>
                    Periode ROI: <strong className="font-mono text-[var(--text)]">{s.portfolio_roi_from ?? "—"}</strong> s.d.{" "}
                    <strong className="font-mono text-[var(--text)]">{s.portfolio_roi_to}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{s.gl_cutover_active ? "GL Cutover: ACTIVE" : "GL Cutover: PENDING"}</span>
                  <Link href="/catalog/plans" className="text-[var(--primary)] hover:underline">Dipakai di Product Studio BEP →</Link>
                </div>
              </div>
            ) : null}

            {s ? (
              <CapexCharts
                summary={s}
                onSelectCategory={(cid) => {
                  setCategoryFilter(cid ?? "");
                  setTab("assets");
                }}
              />
            ) : null}
          </div>
        )
      ) : null}

      {tab === "assets" ? (
        <CapexListPanel
          auth={auth}
          outletIdParam={outletIdParam}
          categories={categories}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          canManage={perms.canManageCapex}
          canDispose={perms.canDisposeCapex}
          onViewDetail={setDetailAsset}
          onOpenStatus={setStatusTarget}
          onOpenDispose={setDisposeTarget}
          onFeedback={setFeedback}
        />
      ) : null}

      {tab === "depreciation" ? (
        <CapexDepreciationPanel
          auth={auth}
          hasFullDepreciation={Boolean(s?.has_finance_full_depreciation)}
          canRunDepreciation={perms.canRunDepreciation}
          onFeedback={setFeedback}
        />
      ) : null}

      {tab === "categories" ? (
        <CapexCategoriesPanel
          auth={auth}
          categories={categories}
          canManage={perms.canDisposeCapex}
          onFeedback={setFeedback}
        />
      ) : null}

      <CapexDetailDrawer
        auth={auth}
        asset={detailAsset}
        canManage={perms.canManageCapex}
        canDispose={perms.canDisposeCapex}
        onClose={() => setDetailAsset(null)}
        onOpenStatus={setStatusTarget}
        onOpenDispose={setDisposeTarget}
        onFeedback={setFeedback}
      />
      <CapexStatusModal auth={auth} asset={statusTarget} onClose={() => setStatusTarget(null)} onFeedback={setFeedback} />
      <CapexDisposeModal auth={auth} asset={disposeTarget} onClose={() => setDisposeTarget(null)} onFeedback={setFeedback} />
    </div>
  );
}
