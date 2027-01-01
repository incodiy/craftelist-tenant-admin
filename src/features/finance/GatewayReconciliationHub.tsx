"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  CraftSlidingTabs,
  ErrorState,
  FeedbackBanner,
  formatIdr,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { usePayablesArPermissions } from "@/hooks/usePayablesArPermissions";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { listGatewaySettlements, type GatewaySettlementDto } from "@/lib/finance-gl-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { FeedbackState } from "@/features/inventory/inventory-labels";
import { GatewaySettlementDetailDrawer } from "./FinanceDetailDrawers";
import { FinancePageShell } from "./FinanceSubNav";
import { ReceivablesPanel } from "./payables-ar/ReceivablesPanel";

type SetRow = GatewaySettlementDto & Record<string, unknown>;

export function GatewayReconciliationHub() {
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const [tab, setTab] = useState<"settlements" | "ar">("settlements");
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [detailSet, setDetailSet] = useState<GatewaySettlementDto | null>(null);

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const perms = usePayablesArPermissions(auth);
  const { todayIso } = useTenantTimezone(auth);
  const allowed = activeRole === "OWNER" || activeRole === "FINANCE_ADMIN";

  const setQ = useQuery({
    queryKey: ["fin-recon", "settlements", activeTenantId],
    queryFn: () => listGatewaySettlements(auth),
    enabled: Boolean(accessToken && activeTenantId && allowed && tab === "settlements"),
  });

  const setRows = (setQ.data?.data ?? []) as SetRow[];

  const setCols: CraftTableProps<SetRow>["columns"] = [
    { key: "payout_date", label_id: "Tgl Cair", label_en: "Date", sortable: true },
    { key: "provider", label_id: "Provider", label_en: "Provider", render: (v) => <StatusBadge label={String(v)} tone="info" /> },
    { key: "bank_reference", label_id: "Referensi Bank", label_en: "Ref", render: (v) => <span className="font-mono text-xs">{String(v)}</span> },
    { key: "gross_amount", label_id: "Bruto (Net Refund)", label_en: "Gross", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "total_mdr_fee", label_id: "Fee MDR + PPN", label_en: "Fee", align: "right", render: (_v, r) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(Number(r.total_mdr_fee) + Number(r.total_ppn_fee)))}</span> },
    { key: "variance_amount", label_id: "Selisih Bank", label_en: "Variance", align: "right", render: (v) => <StatusBadge label={formatIdr(String(v))} tone={Number(v) === 0 ? "success" : "warning"} /> },
    { key: "net_received", label_id: "Diterima Bersih", label_en: "Net", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v))}</span> },
  ];

  return (
    <FinancePageShell
      title="Rekonsiliasi Gateway & Piutang B2B"
      subtitle="Clearing T+0 vs pencairan bank T+1/T+2 (mendukung refund/chargeback & selisih pembulatan) serta invoice B2B terpadu."
      requiredTier="FULL"
    >
      {!allowed ? (
        <SurfaceCard className="text-sm text-[var(--text-muted)]">
          Halaman ini hanya dapat diakses oleh <strong>Pemilik Usaha</strong> atau <strong>Admin Keuangan</strong>.
        </SurfaceCard>
      ) : (
        <div className="space-y-4">
          <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
          <CraftSlidingTabs
            tabs={[
              { id: "settlements" as const, label: "Settlement Gateway" },
              { id: "ar" as const, label: "Piutang B2B (AR)" },
            ]}
            activeId={tab}
            ariaLabel="Tab Rekonsiliasi dan Piutang B2B"
            onChange={setTab}
          />

          {tab === "settlements" ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <StatCard label="Total Batch Settlement" value={setRows.length} tone="neutral" loading={setQ.isLoading} />
                <StatCard label="Batch dengan Selisih" value={setRows.filter((r) => Number(r.variance_amount) !== 0).length} tone="warning" loading={setQ.isLoading} />
              </div>
              {setQ.isError ? <ErrorState message={setQ.error.message} onRetry={() => void setQ.refetch()} /> : null}
              <CraftTable<SetRow>
                tableId="fin-recon-settlements"
                tier="enterprise"
                language="id"
                data={setRows}
                columns={setCols}
                isLoading={setQ.isLoading}
                emptyMessage="Belum ada batch settlement gateway."
                enableExport
                exportFilename="craftelist-gateway-settlements"
                enableRowDuplicate={false}
                enableAuditDrawer={false}
                onRowClick={(row) => setDetailSet(row)}
                onRefresh={() => void setQ.refetch()}
                actions={(row) => (
                  <RowActions onView={() => setDetailSet(row)} viewLabel={`Lihat rincian ${row.bank_reference}`} />
                )}
              />
            </div>
          ) : (
            <ReceivablesPanel
              todayIso={todayIso}
              canManage={perms.canManageReceivables}
              canReverse={perms.canReverse}
              initialBucket=""
              onClearBucket={() => {}}
              onFeedback={setFeedback}
            />
          )}

          <GatewaySettlementDetailDrawer auth={auth} settlement={detailSet} onClose={() => setDetailSet(null)} />
        </div>
      )}
    </FinancePageShell>
  );
}
