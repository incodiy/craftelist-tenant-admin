"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ActionButton,
  ContextualGuideBanner,
  ErrorState,
  FeedbackBanner,
  formatIdr,
  ItemThumbnail,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import {
  fetchInventoryRefs,
  getSupplierPayablesSummary,
  listSupplierPayables,
  type SupplierPayableDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  getDueCountdown,
  PAY_STATUS_META,
  type FeedbackState,
} from "./inventory-labels";
import { PayablePaymentDrawer } from "./PayablePaymentDrawer";
import { PurchaseDetailDrawer } from "./PurchaseDetailDrawer";

type PayableRow = SupplierPayableDto & Record<string, unknown>;

export function SupplierPayablesTab({
  readOnlySummary = false,
}: {
  readOnlySummary?: boolean;
} = {}) {
  const accessToken = useTenantContextStore((s) => s.accessToken);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const { todayIso } = useTenantTimezone(auth);

  const canManage =
    activeRole === "OWNER" ||
    activeRole === "ADMIN_OUTLET" ||
    activeRole === "FINANCE_ADMIN";
  const canPay = canManage && !readOnlySummary;

  const [includeSettled, setIncludeSettled] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [detailPoId, setDetailPoId] = useState<string | null>(null);
  const [selectedPo, setSelectedPo] = useState<SupplierPayableDto | null>(null);
  const [initialPayAmt, setInitialPayAmt] = useState<string | undefined>(undefined);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: Boolean(activeTenantId && canManage),
  });

  const summaryQ = useQuery({
    queryKey: ["inventory", "payables-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getSupplierPayablesSummary(outletIdParam),
    enabled: Boolean(activeTenantId && canManage),
  });

  const payablesQuery = useQuery({
    queryKey: [
      "inventory",
      "payables",
      activeTenantId,
      activeOutletId ?? "all",
      includeSettled,
      overdueOnly,
      searchTerm,
    ],
    queryFn: () =>
      listSupplierPayables({
        page: 1,
        per_page: 100,
        outlet_id: outletIdParam,
        search: searchTerm.trim() || undefined,
        overdue_only: overdueOnly || undefined,
        include_settled: includeSettled,
      }),
    enabled: Boolean(activeTenantId && canManage),
  });

  const rows = (payablesQuery.data?.data ?? []) as PayableRow[];
  const summary = summaryQ.data?.data;

  const filterChips = useMemo(() => {
    const partialCnt = rows.filter((p) => p.payment_status === "PARTIAL").length;
    const tempoCnt = rows.filter((p) => p.payment_status === "TEMPO").length;
    const lunasCnt = rows.filter((p) => p.payment_status === "LUNAS").length;
    const overdueCnt = rows.filter((p) => p.is_overdue).length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: rows.length, filterFn: () => true },
      ...(overdueCnt > 0
        ? [{ id: "OVERDUE", label_id: "Lewat Tempo", label_en: "Overdue", count: overdueCnt, filterFn: (r: PayableRow) => Boolean(r.is_overdue) }]
        : []),
      ...(tempoCnt > 0
        ? [{ id: "TEMPO", label_id: "Tempo", label_en: "Credit", count: tempoCnt, filterFn: (r: PayableRow) => r.payment_status === "TEMPO" }]
        : []),
      ...(partialCnt > 0
        ? [{ id: "PARTIAL", label_id: "Sebagian", label_en: "Partial", count: partialCnt, filterFn: (r: PayableRow) => r.payment_status === "PARTIAL" }]
        : []),
      ...(lunasCnt > 0
        ? [{ id: "LUNAS", label_id: "Lunas", label_en: "Paid", count: lunasCnt, filterFn: (r: PayableRow) => r.payment_status === "LUNAS" }]
        : []),
    ];
  }, [rows]);

  if (!canManage) {
    return (
      <SurfaceCard className="border-[var(--warning)]/40 bg-[var(--warning-bg)] text-sm text-[var(--warning-fg)]">
        Pengelolaan Hutang Supplier hanya dapat diakses oleh peran <strong>Owner</strong>,{" "}
        <strong>Admin Outlet</strong>, dan <strong>Finance Admin</strong>.
      </SurfaceCard>
    );
  }

  const columns: CraftTableProps<PayableRow>["columns"] = [
    {
      key: "po_number",
      label_id: "No. Pembelian & Produk",
      label_en: "PO & Items",
      sortable: true,
      render: (_v, row) => {
        const first = row.items_preview?.[0];
        const extra = Math.max(0, (row.item_count ?? 0) - 1);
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
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {first ? `${first.item_name}${extra > 0 ? ` +${extra} item` : ""}` : `${row.item_count} item`}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: "supplier_name",
      label_id: "Supplier & Kontak",
      label_en: "Supplier",
      sortable: true,
      render: (_v, row) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[var(--text)]">{row.supplier_name}</p>
          <p className="truncate text-[11px] text-[var(--text-muted)]">
            {row.supplier_contact_name ? `${row.supplier_contact_name} · ` : ""}
            {row.supplier_phone ?? row.supplier_code}
          </p>
        </div>
      ),
    },
    {
      key: "due_date",
      label_id: "Jatuh Tempo",
      label_en: "Due Date",
      sortable: true,
      render: (_v: unknown, row: PayableRow) => {
        const due = getDueCountdown(row.due_date, row.payment_status, todayIso);
        return (
          <div className="flex flex-col items-start gap-1 font-mono text-xs tabular-nums">
            <span>{row.due_date ?? "—"}</span>
            {due ? <StatusBadge label={due.label} tone={due.tone} /> : null}
          </div>
        );
      },
    },
    {
      key: "payment_status",
      label_id: "Status",
      label_en: "Status",
      sortable: true,
      filterType: "select",
      render: (val: unknown) => {
        const key = String(val);
        const meta = PAY_STATUS_META[key] ?? { label: key, tone: "neutral" as const };
        return <StatusBadge label={meta.label} tone={meta.tone} dot />;
      },
    },
    {
      key: "balance_due",
      label_id: "Sisa Hutang / Total",
      label_en: "Balance Due",
      align: "right",
      sortable: true,
      render: (_v, row) => (
        <div className="text-right font-mono tabular-nums">
          <p className="text-xs font-bold text-[var(--text)]">{formatIdr(row.balance_due)}</p>
          <p className="text-[11px] text-[var(--text-muted)]">dari {formatIdr(row.total_amount)}</p>
        </div>
      ),
    },
  ];

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
            <StatCard
              label="Nota Belum Lunas"
              value={summary?.unpaid_count ?? 0}
              tone="neutral"
              loading={summaryQ.isLoading}
            />
            <StatCard
              label="Total Sisa Hutang"
              value={formatIdr(summary?.total_balance_due ?? "0")}
              tone="primary"
              loading={summaryQ.isLoading}
            />
            <StatCard
              label="Lewat Jatuh Tempo"
              value={summary?.overdue_count ?? 0}
              subtitle={
                (summary?.overdue_count ?? 0) > 0
                  ? `Tertunggak ${formatIdr(summary?.overdue_balance_due ?? "0")}`
                  : "Semua tepat waktu"
              }
              tone={(summary?.overdue_count ?? 0) > 0 ? "danger" : "success"}
              pulse={(summary?.overdue_count ?? 0) > 0}
              loading={summaryQ.isLoading}
            />
          </div>

          <SurfaceCard className="space-y-3 p-3.5">
            <div className="space-y-1.5">
              <label htmlFor="pay-server-search" className="block text-xs font-semibold text-[var(--text)]">
                Cari di Server (PO / Supplier)
              </label>
              <input
                id="pay-server-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="No. PO atau nama supplier..."
                className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => setOverdueOnly(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Hanya yang lewat jatuh tempo
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={includeSettled}
                onChange={(e) => setIncludeSettled(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Tampilkan yang sudah Lunas
            </label>
          </SurfaceCard>

          <ContextualGuideBanner
            storageKey="payables"
            title="Panduan Hutang Supplier"
            summary="Menampilkan nota pembelian yang belum dibayar penuh (Tempo atau Sebagian). Klik baris untuk melihat kontak supplier, produk, dan riwayat cicilan."
            compact
            defaultOpen
            items={[
              { term: "Cicilan & Pelunasan", description: "Setiap pembayaran dicatat otomatis ke buku kas bisnis tanpa menggandakan beban di Laba Rugi." },
              { term: "Sisa Hutang", description: "Total Tagihan dikurangi seluruh pembayaran yang sudah masuk." },
            ]}
          />
        </>
      }
    >
      {refsQuery.isError ? (
        <ErrorState message={refsQuery.error.message} onRetry={() => void refsQuery.refetch()} />
      ) : null}
      {summaryQ.isError ? (
        <ErrorState message={summaryQ.error.message} onRetry={() => void summaryQ.refetch()} />
      ) : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {readOnlySummary ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary)]/8 px-4 py-3 text-xs text-[var(--text)]">
          <span>
            <strong>Ringkasan Read-Only:</strong> Pelunasan dan pencicilan tagihan supplier{" "}
            <span className="font-mono font-semibold">TEMPO</span> kini terpusat di modul{" "}
            <strong>Keuangan → Utang &amp; Piutang</strong>.
          </span>
          <Link
            href="/finance/payables-ar"
            className="inline-flex min-h-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] px-3 text-[11px] font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
          >
            Buka di Keuangan →
          </Link>
        </div>
      ) : null}

      {payablesQuery.isError ? (
        <ErrorState message={payablesQuery.error.message} onRetry={() => void payablesQuery.refetch()} />
      ) : null}

      <CraftTable<PayableRow>
        tableId="tenant-supplier-payables"
        tier="enterprise"
        language="id"
        data={rows}
        columns={columns}
        isLoading={payablesQuery.isLoading}
        searchPlaceholder="Filter cepat hasil halaman ini..."
        emptyMessage="Tidak ada hutang supplier terbuka."
        enableExport
        exportFilename="craftelist-supplier-payables"
        enableColumnToggle
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        filterChips={filterChips}
        onRowClick={(row) => setDetailPoId(row.purchase_order_id)}
        onRefresh={() => {
          void payablesQuery.refetch();
          void summaryQ.refetch();
        }}
        actions={(row) => (
          <RowActions
            onView={() => setDetailPoId(row.purchase_order_id)}
            viewLabel="Lihat detail PO & riwayat cicilan"
            primaryAction={
              canPay && row.payment_status !== "LUNAS" ? (
                <ActionButton
                  type="button"
                  onClick={() => {
                    setSelectedPo(row);
                    setInitialPayAmt(row.balance_due);
                    setFeedback(null);
                  }}
                  className="h-8 rounded-lg px-2.5 text-[11px]"
                >
                  Bayar
                </ActionButton>
              ) : null
            }
          />
        )}
      />

      <PurchaseDetailDrawer
        auth={auth}
        purchaseId={detailPoId}
        todayIso={todayIso}
        onClose={() => setDetailPoId(null)}
        onPayNow={
          canPay
            ? (_poId, balanceDue) => {
                const hit = rows.find((r) => r.purchase_order_id === detailPoId);
                setDetailPoId(null);
                if (hit) {
                  setSelectedPo(hit);
                  setInitialPayAmt(balanceDue);
                }
              }
            : undefined
        }
      />

      <PayablePaymentDrawer
        payable={selectedPo}
        paymentMethods={refsQuery.data?.paymentMethods ?? []}
        initialAmount={initialPayAmt}
        onClose={() => setSelectedPo(null)}
        onSuccess={(msg) => setFeedback({ kind: "success", text: msg })}
      />
    </InventoryTabLayout>
  );
}
