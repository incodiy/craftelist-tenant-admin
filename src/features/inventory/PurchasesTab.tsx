"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ContextualGuideBanner,
  ErrorState,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  MoneyText,
  RowActions,
  StatCard,
  StatusBadge,
  type StatusTone,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listPurchases, type PurchaseOrderDto } from "@/lib/f4-api";
import {
  formatQty,
  getDueCountdown,
  PAY_STATUS_META,
  sumDecimalStrings,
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
  const [detailId, setDetailId] = useState<string | null>(null);

  const posQuery = useQuery({
    queryKey: ["tenant", "purchases", auth.tenantId],
    queryFn: () => listPurchases(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const purchases = posQuery.data?.data ?? [];
  const totalSpentStr = sumDecimalStrings(purchases.map((p) => p.total_amount));
  const unpaidCount = purchases.filter((p) => p.payment_status !== "LUNAS").length;

  const filterChips = useMemo(() => {
    const lunasCnt = purchases.filter((p) => p.payment_status === "LUNAS").length;
    const partialCnt = purchases.filter((p) => p.payment_status === "PARTIAL").length;
    const tempoCnt = purchases.filter((p) => p.payment_status === "TEMPO").length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: purchases.length, predicate: () => true },
      ...(lunasCnt > 0
        ? [{ id: "LUNAS", label_id: "Lunas", label_en: "Paid", count: lunasCnt, predicate: (r: PurchaseRow) => r.payment_status === "LUNAS" }]
        : []),
      ...(partialCnt > 0
        ? [{ id: "PARTIAL", label_id: "Sebagian", label_en: "Partial", count: partialCnt, predicate: (r: PurchaseRow) => r.payment_status === "PARTIAL" }]
        : []),
      ...(tempoCnt > 0
        ? [{ id: "TEMPO", label_id: "Tempo", label_en: "Credit", count: tempoCnt, predicate: (r: PurchaseRow) => r.payment_status === "TEMPO" }]
        : []),
    ];
  }, [purchases]);

  return (
    <div className="grid gap-5 xl:grid-cols-[310px_minmax(0,1fr)]">
      <aside className="space-y-3 xl:sticky xl:top-[76px] xl:self-start xl:max-h-[calc(100vh-96px)] xl:overflow-y-auto xl:pr-1">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">Riwayat Pembelian Bahan</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
              Klik baris atau ikon mata untuk melihat foto &amp; daftar lengkap bahan, profil supplier, serta riwayat pembayaran.
            </p>
          </div>
          <Link
            href="/inventory/purchases/create"
            className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
          >
            + Catat Pembelian
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
          <StatCard label="Total Transaksi Beli" value={purchases.length} tone="neutral" loading={posQuery.isLoading} />
          <StatCard
            label="Total Belanja Bahan"
            value={formatIdr(totalSpentStr)}
            tone="primary"
            loading={posQuery.isLoading}
          />
          <StatCard
            label="Belum Lunas / Tempo"
            value={unpaidCount}
            tone={unpaidCount > 0 ? "warning" : "success"}
            pulse={unpaidCount > 0}
            loading={posQuery.isLoading}
          />
        </div>

        <ContextualGuideBanner
          storageKey="purchases"
          title="Panduan Pembelian Bahan & Lot"
          summary="Setiap nota pembelian otomatis membuat Lot FEFO baru sesuai tanggal kedaluwarsa dan mencatat pembayaran awal ke buku kas bisnis."
          compact
          defaultOpen
          items={[
            { term: "Total & Dibayar", description: "Tagihan nota dibanding nominal sudah dibayar. Sisanya masuk ke tab Hutang Supplier." },
            { term: "Item Dibeli", description: "Menampilkan bahan/kemasan utama beserta foto. Klik baris untuk rincian lengkap." },
            { term: "Lot FEFO", description: "Setiap baris barang mendapat nomor lot agar stok lama terpakai lebih dulu saat produksi." },
          ]}
        />
      </aside>

      <section className="min-w-0 space-y-4">
        {posQuery.isError ? (
          <ErrorState message={posQuery.error.message} onRetry={() => void posQuery.refetch()} />
        ) : null}

        <CraftTable<PurchaseRow>
        tableId="tenant-purchases-table"
        tier="enterprise"
        language="id"
        data={purchases as PurchaseRow[]}
        isLoading={posQuery.isLoading}
        searchPlaceholder="Cari nomor pembelian, supplier, atau nama bahan..."
        emptyMessage="Belum ada riwayat pembelian. Klik + Catat Pembelian untuk mulai."
        enableExport
        exportFilename="craftelist-purchases"
        enableColumnToggle
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        filterChips={filterChips}
        onRowClick={(row) => setDetailId(row.id)}
        onRefresh={() => void posQuery.refetch()}
        columns={[
          {
            key: "po_number",
            label_id: "No. Pembelian & Item",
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
                    <p className="truncate text-xs font-medium text-[var(--text)]">
                      {first ? (
                        <>
                          {first.item_name} ({formatQty(first.qty_base_received, first.base_unit_code)})
                          {extra > 0 ? (
                            <span className="ml-1.5 rounded-full bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                              +{extra} item lain
                            </span>
                          ) : null}
                        </>
                      ) : (
                        "Tidak ada rincian item"
                      )}
                    </p>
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
              const due = getDueCountdown(row.due_date, row.payment_status);
              return (
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge label={meta.label} tone={meta.tone} dot />
                  {due ? (
                    <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                      {row.due_date} ({due.label})
                    </span>
                  ) : null}
                </div>
              );
            },
          },
          {
            key: "total_amount",
            label_id: "Total / Dibayar",
            label_en: "Total / Paid",
            align: "right",
            sortable: true,
            render: (_v, row) => (
              <div className="flex flex-col items-end gap-0.5">
                <div className="flex items-center gap-1">
                  <MoneyText value={row.total_amount} />
                  <InfoTooltip
                    align="right"
                    title="Ringkasan Pembayaran"
                    content={`Total tagihan: ${formatIdr(row.total_amount)}. Sudah dibayar: ${formatIdr(row.paid_amount)}.`}
                  />
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  Dibayar: {formatIdr(row.paid_amount)}
                </span>
              </div>
            ),
          },
        ]}
        actions={(row) => (
          <RowActions onView={() => setDetailId(row.id)} viewLabel="Lihat detail pembelian" />
        )}
        />
      </section>

      <PurchaseDetailDrawer
        auth={auth}
        purchaseId={detailId}
        onClose={() => setDetailId(null)}
        onJumpToLots={onNavigateTab ? () => onNavigateTab("lots") : undefined}
        onPayNow={onNavigateTab ? () => { setDetailId(null); onNavigateTab("payables"); } : undefined}
      />
    </div>
  );
}
