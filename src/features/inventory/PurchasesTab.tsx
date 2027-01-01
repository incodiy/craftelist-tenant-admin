"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ContextualGuideBanner,
  CraftSelect,
  ErrorState,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  MoneyText,
  RowActions,
  SectionCard,
  StatCard,
  StatusBadge,
  SurfaceCard,
  type StatusTone,
} from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import { formatIndoDateShort } from "@/lib/date-utils";
import {
  getPurchasesSummary,
  listPurchases,
  type PurchaseOrderDto,
} from "@/lib/f4-api";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  formatCostOrLocked,
  formatQty,
  getDueCountdown,
  PAY_STATUS_META,
} from "./inventory-labels";
import { PurchaseDetailDrawer } from "./PurchaseDetailDrawer";

type PurchaseRow = PurchaseOrderDto & Record<string, unknown>;

export function PurchasesTab({
  auth,
  onNavigateTab,
}: {
  auth: TenantAuthOptions;
  onNavigateTab?: (tab: "lots" | "payables") => void;
}) {
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const { todayIso } = useTenantTimezone(auth);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [focusSection, setFocusSection] = useState<"detail" | "history">("detail");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [payStatusFilter, setPayStatusFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const suppliersQ = useQuery({
    queryKey: ["tenant", "masters", "suppliers", auth.tenantId],
    queryFn: () =>
      tenantRequest<{ id: string; name: string }[]>(
        "/masters/suppliers?page=1&per_page=100",
        { method: "GET" },
        auth,
      ),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const summaryQ = useQuery({
    queryKey: ["tenant", "purchases-summary", auth.tenantId, activeOutletId ?? "all"],
    queryFn: () => getPurchasesSummary(auth, outletIdParam),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const posQuery = useQuery({
    queryKey: [
      "tenant",
      "purchases",
      auth.tenantId,
      activeOutletId ?? "all",
      supplierFilter,
      payStatusFilter,
      searchTerm,
    ],
    queryFn: () =>
      listPurchases(auth, {
        page: 1,
        perPage: 100,
        outletId: outletIdParam,
        supplierId: supplierFilter || undefined,
        paymentStatus: payStatusFilter || undefined,
        search: searchTerm.trim() || undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const purchases = posQuery.data?.data ?? [];
  const summary = summaryQ.data?.data;
  const costVisible = summary?.cost_visible ?? purchases[0]?.cost_visible ?? true;

  const filterChips = useMemo(() => {
    const lunasCnt = purchases.filter((p) => p.payment_status === "LUNAS").length;
    const partialCnt = purchases.filter((p) => p.payment_status === "PARTIAL").length;
    const tempoCnt = purchases.filter((p) => p.payment_status === "TEMPO").length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: purchases.length, filterFn: () => true },
      ...(lunasCnt > 0
        ? [{ id: "LUNAS", label_id: "Lunas", label_en: "Paid", count: lunasCnt, filterFn: (r: PurchaseRow) => r.payment_status === "LUNAS" }]
        : []),
      ...(partialCnt > 0
        ? [{ id: "PARTIAL", label_id: "Sebagian", label_en: "Partial", count: partialCnt, filterFn: (r: PurchaseRow) => r.payment_status === "PARTIAL" }]
        : []),
      ...(tempoCnt > 0
        ? [{ id: "TEMPO", label_id: "Tempo", label_en: "Credit", count: tempoCnt, filterFn: (r: PurchaseRow) => r.payment_status === "TEMPO" }]
        : []),
    ];
  }, [purchases]);

  const openDetail = (id: string, section: "detail" | "history") => {
    setFocusSection(section);
    setDetailId(id);
  };

  const totalSpentLabel = formatCostOrLocked(summary?.total_amount, summary?.cost_visible ?? costVisible, formatIdr);
  const unpaidBalanceLabel = formatCostOrLocked(summary?.unpaid_balance, summary?.cost_visible ?? costVisible, formatIdr);

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
            <StatCard
              label="Total Transaksi Beli"
              value={summary?.total_count ?? 0}
              subtitle={costVisible ? `Total ${totalSpentLabel}` : "Nominal terkunci (RBAC)"}
              tone="neutral"
              loading={summaryQ.isLoading}
            />
            <StatCard
              label="Total Belanja Bahan"
              value={totalSpentLabel}
              subtitle={`${summary?.total_count ?? 0} nota pembelian tercatat`}
              tone="primary"
              loading={summaryQ.isLoading}
            />
            <StatCard
              label="Belum Lunas / Tempo"
              value={summary?.unpaid_count ?? 0}
              subtitle={
                (summary?.unpaid_count ?? 0) > 0
                  ? `${unpaidBalanceLabel}${summary?.nearest_due_date ? ` · Terdekat: ${formatIndoDateShort(summary.nearest_due_date)}` : ""}`
                  : "Semua nota sudah lunas"
              }
              tone={(summary?.unpaid_count ?? 0) > 0 ? "warning" : "success"}
              pulse={(summary?.overdue_count ?? 0) > 0}
              loading={summaryQ.isLoading}
            />
          </div>

          <SurfaceCard className="space-y-3 p-3.5">
            <div className="space-y-1.5">
              <label htmlFor="po-server-search" className="block text-xs font-semibold text-[var(--text)]">
                Cari di Server (PO / Supplier)
              </label>
              <input
                id="po-server-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="No. PO atau nama pemasok..."
                className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
              />
            </div>
            <CraftSelect
              id="po-supplier-filter"
              label="Filter Pemasok"
              value={supplierFilter}
              onChange={setSupplierFilter}
              placeholder="Semua Pemasok"
              options={[
                { value: "", label: "Semua Pemasok" },
                ...(suppliersQ.data?.data ?? []).map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
            <CraftSelect
              id="po-pay-status-filter"
              label="Status Bayar"
              value={payStatusFilter}
              onChange={setPayStatusFilter}
              options={[
                { value: "", label: "Semua Status" },
                { value: "LUNAS", label: "Lunas" },
                { value: "PARTIAL", label: "Sebagian" },
                { value: "TEMPO", label: "Tempo" },
              ]}
            />
          </SurfaceCard>

          <ContextualGuideBanner
            storageKey="purchases"
            title="Panduan Pembelian Bahan & Lot"
            summary="Setiap nota pembelian otomatis membuat Lot FEFO baru sesuai tanggal kedaluwarsa dan mencatat pembayaran awal ke buku kas bisnis."
            compact
            defaultOpen
            items={[
              { term: "Total & Dibayar", description: "Tagihan nota dibanding nominal sudah dibayar. Sisanya masuk ke tab Hutang Supplier." },
              { term: "Item Dibeli", description: "Hover/klik lencana +N item lain untuk melihat daftar lengkap bahan & kuantitas." },
              { term: "Riwayat Log", description: "Klik ikon jam di kolom Aksi untuk melihat riwayat pembayaran & catatan transaksi." },
            ]}
          />
        </>
      }
    >
      {posQuery.isError ? (
        <ErrorState message={posQuery.error.message} onRetry={() => void posQuery.refetch()} />
      ) : null}
      {summaryQ.isError ? (
        <ErrorState message={summaryQ.error.message} onRetry={() => void summaryQ.refetch()} />
      ) : null}

      <SectionCard
        title="Daftar Pembelian Bahan (PO)"
        subtitle="Pantau nota pembelian aktual, status lunas/tempo, serta akses cepat ke lot FEFO."
        aside={<StatusBadge label={`${summary?.total_count ?? purchases.length} Nota`} tone="neutral" />}
        className="space-y-4"
      >
        <div className="overflow-x-auto">
          <CraftTable<PurchaseRow>
            tableId="tenant-purchases-table"
            tier="enterprise"
            language="id"
            data={purchases as PurchaseRow[]}
            isLoading={posQuery.isLoading}
            searchPlaceholder="Filter cepat hasil halaman ini..."
            emptyMessage="Belum ada riwayat pembelian. Klik + Catat Pembelian untuk mulai."
            enableExport
            exportFilename="craftelist-purchases"
            enableColumnToggle
            enableRowDuplicate={false}
            enableAuditDrawer={false}
            filterChips={filterChips}
            onRowClick={(row) => openDetail(row.id, "detail")}
            onRefresh={() => {
              void posQuery.refetch();
              void summaryQ.refetch();
            }}
            columns={[
              {
                key: "po_number",
                label_id: "No. Pembelian & Item",
                label_en: "PO & Items",
                sortable: true,
                render: (_v, row) => {
                  const allPrev = row.items_preview ?? [];
                  const first = allPrev[0];
                  const others = allPrev.slice(1);
                  const extra = Math.max(0, (row.item_count ?? 0) - 1);
                  const hiddenMore = Math.max(0, extra - others.length);
                  return (
                    <div className="flex items-center gap-3">
                      <ItemThumbnail
                        src={first?.image_url}
                        alt={first?.item_name ?? row.po_number}
                        itemType={first?.item_type}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.po_number}</p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--text)]">
                          {first ? (
                            <>
                              <span className="truncate">
                                {first.item_name} ({formatQty(first.qty_base_received, first.base_unit_code)})
                              </span>
                              {extra > 0 ? (
                                <InfoTooltip
                                  align="left"
                                  widthClass="w-80"
                                  title={`+${extra} Item Lainnya (${row.po_number})`}
                                  content={
                                    <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
                                      {others.map((it) => (
                                        <li key={it.inventory_item_id + it.sku_code} className="flex items-center justify-between gap-2 border-b border-[var(--border)]/40 pb-1 last:border-b-0 last:pb-0">
                                          <span className="truncate text-[var(--text)]">
                                            {it.item_name} <span className="font-mono text-[10px] text-[var(--text-muted)]">({it.sku_code})</span>
                                          </span>
                                          <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--primary)] tabular-nums">
                                            {formatQty(it.qty_base_received, it.base_unit_code)}
                                          </span>
                                        </li>
                                      ))}
                                      {hiddenMore > 0 ? (
                                        <li className="pt-1 text-[10px] italic text-[var(--text-muted)]">
                                          +{hiddenMore} item lainnya — klik baris untuk detail lengkap.
                                        </li>
                                      ) : null}
                                    </ul>
                                  }
                                >
                                  <span className="cursor-help rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] transition hover:border-[var(--primary)]/50 hover:text-[var(--primary)]">
                                    +{extra} item lain
                                  </span>
                                </InfoTooltip>
                              ) : null}
                            </>
                          ) : (
                            "Tidak ada rincian item"
                          )}
                        </div>
                      </div>
                    </div>
                  );
                },
              },
              {
                key: "supplier_name",
                label_id: "Supplier & Outlet",
                label_en: "Supplier",
                sortable: true,
                render: (_v, row) => (
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text)]">{row.supplier_name}</p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {row.outlet_name} · {row.supplier_code}
                    </p>
                  </div>
                ),
              },
              {
                key: "payment_status",
                label_id: "Status & Tempo",
                label_en: "Status",
                sortable: true,
                filterType: "select",
                render: (_v, row) => {
                  const meta = PAY_STATUS_META[row.payment_status] ?? { label: row.payment_status, tone: "neutral" as StatusTone };
                  const due = getDueCountdown(row.due_date, row.payment_status, todayIso);
                  return (
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge label={meta.label} tone={meta.tone} dot />
                      {due ? (
                        <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                          {formatIndoDateShort(row.due_date)} ({due.label})
                        </span>
                      ) : null}
                    </div>
                  );
                },
              },
              {
                key: "purchase_date",
                label_id: "Tgl. Pembelian",
                label_en: "Purchase Date",
                sortable: true,
                render: (_v, row) => (
                  <span className="font-mono text-xs text-[var(--text)] tabular-nums">
                    {formatIndoDateShort(row.purchase_date)}
                  </span>
                ),
              },
              {
                key: "total_amount",
                label_id: "Total / Dibayar",
                label_en: "Total / Paid",
                align: "right",
                sortable: true,
                render: (_v, row) => (
                  <div className="flex flex-col items-end gap-0.5">
                    {row.cost_visible && row.total_amount != null ? (
                      <>
                        <div className="flex items-center gap-1">
                          <MoneyText value={row.total_amount} />
                          <InfoTooltip
                            align="right"
                            title="Ringkasan Pembayaran"
                            content={`Total tagihan: ${formatIdr(row.total_amount)}. Sudah dibayar: ${formatCostOrLocked(row.paid_amount, row.cost_visible, formatIdr)}.`}
                          />
                        </div>
                        <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                          Dibayar: {formatCostOrLocked(row.paid_amount, row.cost_visible, formatIdr)}
                        </span>
                      </>
                    ) : (
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        {formatCostOrLocked(null, false, formatIdr)}
                      </span>
                    )}
                  </div>
                ),
              },
            ]}
            actions={(row) => (
              <RowActions
                onView={() => openDetail(row.id, "detail")}
                viewLabel="Lihat detail pembelian"
                onHistory={() => openDetail(row.id, "history")}
                historyLabel="Lihat riwayat pembayaran & log"
              />
            )}
          />
        </div>
      </SectionCard>

      <PurchaseDetailDrawer
        auth={auth}
        purchaseId={detailId}
        focusSection={focusSection}
        todayIso={todayIso}
        onClose={() => setDetailId(null)}
        onJumpToLots={onNavigateTab ? () => onNavigateTab("lots") : undefined}
        onPayNow={onNavigateTab ? () => { setDetailId(null); onNavigateTab("payables"); } : undefined}
      />
    </InventoryTabLayout>
  );
}
