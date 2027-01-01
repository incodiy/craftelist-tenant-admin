"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ActionButton,
  ContextualGuideBanner,
  CraftSlidingTabs,
  ErrorState,
  FeedbackBanner,
  formatIdr,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  StatCard,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useFullscreen } from "@/hooks/useFullscreen";
import { usePayablesArPermissions } from "@/hooks/usePayablesArPermissions";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { getPayablesArOverview } from "@/lib/payables-ar-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { FeedbackState } from "@/features/inventory/inventory-labels";
import { PayablesArCharts } from "./PayablesArCharts";
import { PayablesPanel } from "./PayablesPanel";
import { PoKasbonPanel } from "./PoKasbonPanel";
import { ReceivablesPanel } from "./ReceivablesPanel";

type HubTab = "overview" | "ap" | "ar" | "po_kasbon";

export function PayablesArHub() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const { isFullscreen, toggleFullscreen } = useFullscreen({
    nativeOnly: true,
    exitOnUnmount: false,
  });

  const [tab, setTab] = useState<HubTab>("overview");
  const [apBucket, setApBucket] = useState("");
  const [arBucket, setArBucket] = useState("");
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const perms = usePayablesArPermissions(auth);
  const { todayIso } = useTenantTimezone(auth);

  const canAccess = perms.canViewPayables || perms.canViewReceivables;

  const overviewQ = useQuery({
    queryKey: ["payables-ar", "overview", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getPayablesArOverview(outletIdParam),
    enabled: Boolean(accessToken && activeTenantId && canAccess),
  });

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await Promise.all([
        overviewQ.refetch(),
        qc.invalidateQueries({ queryKey: ["payables-ar"] }),
        qc.invalidateQueries({ queryKey: ["inventory"] }),
      ]);
      setFeedback({ kind: "success", text: "Data Utang & Piutang berhasil dimuat ulang." });
    } catch (e) {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memuat ulang data." });
    } finally {
      setRefreshing(false);
    }
  }

  const ov = overviewQ.data?.data;
  const apSum = ov?.payables_summary;
  const arSum = ov?.receivables_summary;
  const apTotal = Number(apSum?.total_balance_due ?? 0);
  const arTotal = Number(arSum?.total_balance_due ?? 0);
  const poTotal = Number(ov?.po_receivables_total ?? 0);
  const kbTotal = Number(ov?.kasbon_total ?? 0);
  const netPos = Number(ov?.net_position ?? 0);

  if (!perms.isLoading && !canAccess) {
    return (
      <SurfaceCard className="border-[var(--warning)]/40 bg-[var(--warning-bg)] text-sm text-[var(--warning-fg)]">
        Halaman Utang &amp; Piutang memerlukan izin <strong>Lihat Utang Supplier</strong> atau{" "}
        <strong>Lihat Piutang B2B</strong>. Owner dapat mengatur akses di{" "}
        <Link href="/settings/staff" className="underline">Pengaturan Staf &amp; RBAC</Link>.
      </SurfaceCard>
    );
  }

  const tabs = [
    { id: "overview" as const, label: "Ringkasan & Aging" },
    ...(perms.canViewPayables ? [{ id: "ap" as const, label: `Utang Supplier (${apSum?.unpaid_count ?? 0})` }] : []),
    ...(perms.canViewReceivables ? [{ id: "ar" as const, label: `Piutang B2B (${arSum?.open_count ?? 0})` }] : []),
    { id: "po_kasbon" as const, label: `PO & Kasbon (${(ov?.po_receivables_count ?? 0) + (ov?.kasbon_count ?? 0)})` },
  ];

  const showChartsCounterparties =
    (arSum?.top_customers?.length ?? 0) >= (apSum?.top_suppliers?.length ?? 0) &&
    (arSum?.top_customers?.length ?? 0) > 0
      ? { title: "Top Klien B2B (Piutang)", items: arSum!.top_customers, mode: "AR" as const }
      : { title: "Top Supplier (Utang TEMPO)", items: apSum?.top_suppliers ?? [], mode: "AP" as const };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {isFullscreen ? (
            <h2 className="text-base font-bold text-[var(--text)]">Utang &amp; Piutang</h2>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton type="button" variant="secondary" onClick={toggleFullscreen} className="min-h-9 gap-1.5 text-xs">
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {isFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
          </ActionButton>
          <ActionButton type="button" variant="secondary" onClick={() => void handleRefresh()} disabled={refreshing} className="min-h-9 gap-1.5 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Muat Ulang
          </ActionButton>
          {perms.canManageReceivables ? (
            <Link
              href="/finance/payables-ar/receivables/create"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" /> Invoice Piutang B2B
            </Link>
          ) : null}
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {overviewQ.isError ? (
        <ErrorState message={overviewQ.error.message} onRetry={() => void overviewQ.refetch()} />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Utang Supplier (AP)"
          value={formatIdr(String(apTotal))}
          subtitle={`${apSum?.overdue_count ?? 0} lewat tempo`}
          tone={(apSum?.overdue_count ?? 0) > 0 ? "danger" : "neutral"}
          pulse={(apSum?.overdue_count ?? 0) > 0}
          loading={overviewQ.isLoading}
        />
        <StatCard
          label="Piutang B2B (AR)"
          value={formatIdr(String(arTotal))}
          subtitle={`${arSum?.overdue_count ?? 0} lewat tempo`}
          tone={(arSum?.overdue_count ?? 0) > 0 ? "warning" : "success"}
          loading={overviewQ.isLoading}
        />
        <StatCard
          label="Sisa Piutang PO"
          value={formatIdr(String(poTotal))}
          subtitle={`${ov?.po_receivables_count ?? 0} pesanan aktif`}
          tone="primary"
          loading={overviewQ.isLoading}
        />
        <StatCard
          label="Kasbon Karyawan"
          value={ov?.can_view_kasbon ? formatIdr(String(kbTotal)) : "Terkunci"}
          subtitle={ov?.can_view_kasbon ? `${ov.kasbon_count} aktif` : "Khusus Owner/Finance"}
          tone="neutral"
          loading={overviewQ.isLoading}
        />
        <StatCard
          label="Posisi Bersih (AR - AP)"
          value={formatIdr(String(netPos))}
          subtitle={netPos >= 0 ? "Surplus tagihan masuk" : "Kewajiban > tagihan"}
          tone={netPos >= 0 ? "success" : "danger"}
          loading={overviewQ.isLoading}
        />
      </div>

      <CraftSlidingTabs
        tabs={tabs}
        activeId={tab}
        ariaLabel="Tab Utang dan Piutang"
        onChange={setTab}
      />

      {tab === "overview" ? (
        <div className="space-y-4">
          <PayablesArCharts
            apBuckets={apSum?.aging_buckets ?? []}
            arBuckets={arSum?.aging_buckets ?? []}
            topCounterparties={showChartsCounterparties.items}
            counterpartyTitle={showChartsCounterparties.title}
            activeBucket={apBucket || arBucket}
            onSelectBucket={(bucket, target) => {
              if (target === "AP" && perms.canViewPayables) {
                setApBucket(bucket);
                setTab("ap");
              } else if (perms.canViewReceivables) {
                setArBucket(bucket);
                setTab("ar");
              }
            }}
          />
          {ov ? <PoKasbonPanel overview={ov} /> : null}
          <ContextualGuideBanner
            storageKey="payables-ar-hub"
            title="Panduan Pusat Utang & Piutang"
            summary="Seluruh pembayaran supplier (AP) dan pelunasan invoice B2B (AR) bersifat append-only dengan pembalikan teraudit serta otomatis terhubung ke Buku Kas Bisnis."
            defaultOpen={false}
            compact
            items={[
              { term: "Utang Supplier (AP)", description: "Nota pembelian TEMPO/PARTIAL yang sudah diterima (RECEIVED). Setiap pembayaran mencatat kas keluar SUPPLIER_PAYMENT tanpa menggandakan beban P&L." },
              { term: "Piutang B2B (AR)", description: "Tagihan klien B2B dengan status lewat tempo dinamis (OVERDUE). Pelunasan mencatat kas masuk AR_PAYMENT terpisah dari penjualan kasir ORDER_REVENUE." },
              { term: "Bukti & Pembalikan", description: "Bukti transfer disimpan privat (signed URL ≤ 5 menit). Kesalahan input dikoreksi lewat tombol Balik dengan alasan wajib." },
            ]}
          />
        </div>
      ) : null}

      {tab === "ap" && perms.canViewPayables ? (
        <PayablesPanel
          todayIso={todayIso}
          canPay={perms.canManagePayables}
          canReverse={perms.canReverse}
          initialBucket={apBucket}
          onClearBucket={() => setApBucket("")}
          onFeedback={setFeedback}
        />
      ) : null}

      {tab === "ar" && perms.canViewReceivables ? (
        <ReceivablesPanel
          todayIso={todayIso}
          canManage={perms.canManageReceivables}
          canReverse={perms.canReverse}
          initialBucket={arBucket}
          onClearBucket={() => setArBucket("")}
          onFeedback={setFeedback}
        />
      ) : null}

      {tab === "po_kasbon" && ov ? <PoKasbonPanel overview={ov} /> : null}
    </div>
  );
}
