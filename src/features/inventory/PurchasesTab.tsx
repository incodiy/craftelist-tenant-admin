"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { CraftTable } from "@craftelist/ui/table";
import {
  ErrorState,
  formatIdr,
  MoneyText,
  StatCard,
  StatusBadge,
  type StatusTone,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listPurchases, type PurchaseOrderDto } from "@/lib/f4-api";
import { PAY_STATUS_META, sumDecimalStrings } from "./inventory-labels";

type PurchaseRow = PurchaseOrderDto & Record<string, unknown>;

export function PurchasesTab({ auth }: { auth: TenantAuthOptions }) {
  const posQuery = useQuery({
    queryKey: ["tenant", "purchases", auth.tenantId],
    queryFn: () => listPurchases(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const purchases = posQuery.data?.data ?? [];
  const totalSpentStr = sumDecimalStrings(purchases.map((p) => p.total_amount));
  const unpaidCount = purchases.filter((p) => p.payment_status !== "LUNAS").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Riwayat Pembelian Bahan</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Setiap pembelian otomatis menerbitkan lot FEFO baru dan mencatat pembayaran awal ke buku kas.
          </p>
        </div>
        <Link
          href="/inventory/purchases/create"
          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
        >
          + Catat Pembelian
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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

      {posQuery.isError ? (
        <ErrorState message={posQuery.error.message} onRetry={() => void posQuery.refetch()} />
      ) : null}

      <CraftTable<PurchaseRow>
        tableId="tenant-purchases-table"
        tier="enterprise"
        language="id"
        data={purchases as PurchaseRow[]}
        isLoading={posQuery.isLoading}
        searchPlaceholder="Cari nomor pembelian atau tanggal..."
        emptyMessage="Belum ada riwayat pembelian. Klik + Catat Pembelian untuk mulai."
        enableExport
        exportFilename="craftelist-purchases"
        enableColumnToggle
        onRefresh={() => void posQuery.refetch()}
        columns={[
          {
            key: "po_number",
            label_id: "No. Pembelian",
            label_en: "PO Number",
            sortable: true,
            render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
          },
          {
            key: "purchase_date",
            label_id: "Tanggal",
            label_en: "Date",
            sortable: true,
            render: (v) => <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">{String(v)}</span>,
          },
          {
            key: "payment_status",
            label_id: "Status Bayar",
            label_en: "Payment Status",
            sortable: true,
            filterType: "select",
            render: (v) => {
              const key = String(v);
              const meta = PAY_STATUS_META[key] ?? { label: key, tone: "neutral" as StatusTone };
              return <StatusBadge label={meta.label} tone={meta.tone} dot />;
            },
          },
          {
            key: "due_date",
            label_id: "Jatuh Tempo",
            label_en: "Due Date",
            sortable: true,
            render: (v) => (
              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                {v ? String(v) : "—"}
              </span>
            ),
          },
          {
            key: "total_amount",
            label_id: "Total",
            label_en: "Total",
            align: "right",
            sortable: true,
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
          {
            key: "paid_amount",
            label_id: "Dibayar",
            label_en: "Paid",
            align: "right",
            sortable: true,
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
        ]}
      />
    </div>
  );
}
