"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  AlertTriangle,
  ContextualGuideBanner,
  CraftDateInput,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  ExternalLink,
  InfoTooltip,
  ItemThumbnail,
  RowActions,
  StatCard,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  addDaysToIsoDate,
  formatIndoDateShort,
  getLocalTodayIso,
} from "@/lib/date-utils";
import type { MasterRefItem } from "@/lib/f3-api";
import { tenantRequest } from "@/lib/api-client";
import { getMaterialShortages, type MaterialShortageDto } from "@/lib/f4-api";
import { InventoryTabLayout } from "@/features/inventory/InventoryTabLayout";
import {
  buildShortageBadge,
  formatCleanQty,
} from "./production-utils";

type ShortageItem = MaterialShortageDto["items"][number];
type ShortageRow = ShortageItem & Record<string, unknown>;

export function ShortageBoardTab({ auth }: { auth: TenantAuthOptions }) {
  const today = useMemo(() => getLocalTodayIso(), []);
  const nextWeek = useMemo(() => addDaysToIsoDate(today, 7), [today]);
  const [outletId, setOutletId] = useState("");
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(nextWeek);
  const [selectedItem, setSelectedItem] = useState<ShortageItem | null>(null);

  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", auth.tenantId],
    queryFn: () =>
      tenantRequest<MasterRefItem[]>("/outlets?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const activeOutlet = outletId || outletsQ.data?.data[0]?.id || "";
  const shortageQ = useQuery({
    queryKey: ["tenant", "material-shortages", auth.tenantId, activeOutlet, dateFrom, dateTo],
    queryFn: () => getMaterialShortages(auth, activeOutlet, dateFrom, dateTo),
    enabled: Boolean(auth.token && auth.tenantId && activeOutlet && dateFrom && dateTo),
  });

  const data = shortageQ.data?.data;
  const items = data?.items ?? [];
  const shortCount = items.filter((i) => Number(i.shortage_qty) > 0).length;
  const potentialRiskCount = items.filter(
    (i) => Number(i.shortage_qty) === 0 && Number(i.potential_demand_qty) > Number(i.eligible_stock_qty),
  ).length;
  const okCount = items.length - shortCount - potentialRiskCount;

  const filterChips = useMemo(
    () => [
      { id: "__all__", label_id: "Semua", label_en: "All", count: items.length, filterFn: () => true },
      ...(shortCount > 0
        ? [
            {
              id: "SHORT",
              label_id: "Kurang Pasti",
              label_en: "Confirmed Short",
              count: shortCount,
              filterFn: (r: ShortageRow) => Number(r.shortage_qty) > 0,
            },
          ]
        : []),
      ...(potentialRiskCount > 0
        ? [
            {
              id: "POTENTIAL",
              label_id: "Cek Potensi",
              label_en: "Watch Potential",
              count: potentialRiskCount,
              filterFn: (r: ShortageRow) =>
                Number(r.shortage_qty) === 0 &&
                Number(r.potential_demand_qty) > Number(r.eligible_stock_qty),
            },
          ]
        : []),
      ...(okCount > 0
        ? [
            {
              id: "OK",
              label_id: "Cukup",
              label_en: "Sufficient",
              count: okCount,
              filterFn: (r: ShortageRow) =>
                Number(r.shortage_qty) === 0 &&
                Number(r.potential_demand_qty) <= Number(r.eligible_stock_qty),
            },
          ]
        : []),
    ],
    [items.length, shortCount, potentialRiskCount, okCount],
  );

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-1">
            <StatCard
              label="Total Bahan Dipantau"
              value={items.length}
              subtitle={
                data?.source_warehouse_name ? `Gudang: ${data.source_warehouse_name}` : undefined
              }
              tone="neutral"
              loading={shortageQ.isLoading}
            />
            <StatCard
              label="Kurang Pasti (Beli)"
              value={shortCount}
              subtitle={
                data?.in_production_order_count
                  ? `Termasuk ${data.in_production_order_count} PO dalam produksi`
                  : undefined
              }
              tone={shortCount > 0 ? "danger" : "success"}
              pulse={shortCount > 0}
              loading={shortageQ.isLoading}
            />
            <StatCard
              label="Perlu Cek Potensi"
              value={potentialRiskCount}
              subtitle="PO menunggu bayar/verifikasi"
              tone={potentialRiskCount > 0 ? "warning" : "neutral"}
              loading={shortageQ.isLoading}
            />
            <StatCard
              label="Stok Layak Cukup"
              value={okCount}
              tone="success"
              loading={shortageQ.isLoading}
            />
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
            {outletsQ.isError ? (
              <ErrorState message={outletsQ.error.message} onRetry={() => void outletsQ.refetch()} />
            ) : (
              <CraftSelect
                id="shortage-outlet"
                label="Filter Outlet"
                value={activeOutlet}
                onChange={setOutletId}
                loading={outletsQ.isLoading}
                options={(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
              />
            )}
            <div className="space-y-1.5">
              <label htmlFor="shortage-from" className="block text-xs font-semibold text-[var(--text)]">
                Dari Tanggal Ambil
              </label>
              <CraftDateInput
                id="shortage-from"
                ariaLabel="Dari Tanggal"
                value={dateFrom}
                max={dateTo}
                allowClear={false}
                onChange={setDateFrom}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="shortage-to" className="block text-xs font-semibold text-[var(--text)]">
                Sampai Tanggal Ambil
              </label>
              <CraftDateInput
                id="shortage-to"
                ariaLabel="Sampai Tanggal"
                value={dateTo}
                min={dateFrom}
                allowClear={false}
                onChange={setDateTo}
              />
            </div>
          </div>

          <ContextualGuideBanner
            storageKey="shortage-board"
            title="Cara Membaca Shortage Board"
            summary="Membandingkan kebutuhan bahan dari Pre-Order (termasuk 1-level sub-recipe) terhadap stok layak pakai yang belum kedaluwarsa pada tanggal batas akhir."
            compact
            items={[
              {
                term: "Kebutuhan Pasti",
                description:
                  "Total bahan dari PO berstatus Terkonfirmasi & Dalam Produksi (yang belum punya batch selesai).",
              },
              {
                term: "Potensi PO",
                description:
                  "Kebutuhan dari PO yang masih menunggu pembayaran atau verifikasi bukti bayar.",
              },
              {
                term: "Cutoff Kedaluwarsa",
                description: `Hanya menghitung lot dengan expiry ≥ ${formatIndoDateShort(dateTo)} (lebih ketat dari tab Peringatan Stok).`,
              },
            ]}
          />
        </>
      }
    >
      {shortageQ.isError ? (
        <ErrorState message={shortageQ.error.message} onRetry={() => void shortageQ.refetch()} />
      ) : null}

      <CraftTable<ShortageRow>
        tableId="tenant-shortage-board"
        tier="enterprise"
        language="id"
        data={items as ShortageRow[]}
        isLoading={shortageQ.isLoading || outletsQ.isLoading}
        searchPlaceholder="Cari nama bahan atau SKU..."
        emptyMessage="Tidak ada kebutuhan bahan PO pada rentang tanggal ini."
        enableExport
        exportFilename="craftelist-shortage-board"
        filterChips={filterChips}
        onRefresh={() => void shortageQ.refetch()}
        onRowClick={(row) => setSelectedItem(row)}
        columns={[
          {
            key: "item_name",
            label_id: "Bahan / Kemasan",
            label_en: "Material",
            sortable: true,
            render: (_v, row) => (
              <div className="flex items-center gap-2.5">
                <ItemThumbnail src={row.image_url} alt={row.item_name} itemType="RAW_MATERIAL" size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--text)]">{row.item_name}</p>
                  <p className="font-mono text-[10px] text-[var(--text-muted)]">
                    {row.sku_code} · {row.base_unit_code}
                  </p>
                </div>
              </div>
            ),
          },
          {
            key: "status",
            label_id: "Status",
            label_en: "Status",
            sortable: true,
            render: (_v, row) => {
              const badge = buildShortageBadge(
                row.shortage_qty,
                row.potential_demand_qty,
                row.eligible_stock_qty,
              );
              return <StatusBadge label={badge.label} tone={badge.tone} dot />;
            },
          },
          {
            key: "confirmed_demand_qty",
            label_id: "Pasti / Potensi",
            label_en: "Confirmed / Potential",
            align: "right",
            render: (_v, row) => (
              <div className="text-right font-mono text-xs tabular-nums">
                <p className="font-semibold text-[var(--text)]">
                  {formatCleanQty(row.confirmed_demand_qty, 4)} {row.base_unit_code}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  Potensi {formatCleanQty(row.potential_demand_qty, 4)} {row.base_unit_code}
                </p>
              </div>
            ),
          },
          {
            key: "eligible_stock_qty",
            label_id: "Stok Layak",
            label_en: "Eligible Stock",
            align: "right",
            render: (_v, row) => (
              <div className="text-right font-mono text-xs tabular-nums">
                <div className="flex items-center justify-end gap-1">
                  <span className="text-[var(--text)]">
                    {formatCleanQty(row.eligible_stock_qty, 4)} {row.base_unit_code}
                  </span>
                  {row.has_expired_stock_excluded ? (
                    <InfoTooltip
                      title="Lot Kedaluwarsa Dikecualikan"
                      content={`Ada ${formatCleanQty(row.expired_excluded_qty, 4)} ${row.base_unit_code} stok yang kedaluwarsa sebelum ${formatIndoDateShort(dateTo)} sehingga tidak dihitung layak pakai.`}
                    />
                  ) : null}
                </div>
                {row.has_expired_stock_excluded ? (
                  <p className="text-[10px] font-medium text-[var(--danger-fg)]">
                    -{formatCleanQty(row.expired_excluded_qty, 2)} exp
                  </p>
                ) : null}
              </div>
            ),
          },
          {
            key: "shortage_qty",
            label_id: "Kurang Pasti",
            label_en: "Shortage",
            align: "right",
            render: (_v, row) => (
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  Number(row.shortage_qty) > 0 ? "text-[var(--danger-fg)]" : "text-[var(--text-muted)]"
                }`}
              >
                {formatCleanQty(row.shortage_qty, 4)} {row.base_unit_code}
              </span>
            ),
          },
        ]}
        actions={(row) => (
          <RowActions
            onView={() => setSelectedItem(row)}
            viewLabel={`Lihat rincian ${row.item_name}`}
          />
        )}
      />

      <DetailDrawer
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem ? selectedItem.item_name : "Detail Kekurangan Bahan"}
        subtitle={
          selectedItem
            ? `SKU: ${selectedItem.sku_code} · Satuan: ${selectedItem.base_unit_code}`
            : undefined
        }
        badge={
          selectedItem ? (
            <StatusBadge
              {...buildShortageBadge(
                selectedItem.shortage_qty,
                selectedItem.potential_demand_qty,
                selectedItem.eligible_stock_qty,
              )}
              dot
            />
          ) : null
        }
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <Link
              href="/inventory/purchases/create"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90"
            >
              Beli Stok Bahan
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="inline-flex min-h-9 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
            >
              Tutup
            </button>
          </div>
        }
      >
        {selectedItem ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/55 p-3">
              <ItemThumbnail
                src={selectedItem.image_url}
                alt={selectedItem.item_name}
                itemType="RAW_MATERIAL"
                size="lg"
              />
              <div>
                <p className="text-sm font-bold text-[var(--text)]">{selectedItem.item_name}</p>
                <p className="font-mono text-xs text-[var(--text-muted)]">
                  Gudang sumber: {data?.source_warehouse_name ?? "—"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-[var(--border)] p-3">
                <p className="text-[var(--text-muted)]">Kebutuhan Pasti</p>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                  {formatCleanQty(selectedItem.confirmed_demand_qty, 4)} {selectedItem.base_unit_code}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] p-3">
                <p className="text-[var(--text-muted)]">Potensi PO</p>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                  {formatCleanQty(selectedItem.potential_demand_qty, 4)} {selectedItem.base_unit_code}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] p-3">
                <p className="text-[var(--text-muted)]">Stok Layak (exp ≥ {formatIndoDateShort(dateTo)})</p>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                  {formatCleanQty(selectedItem.eligible_stock_qty, 4)} {selectedItem.base_unit_code}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] p-3">
                <p className="text-[var(--text-muted)]">Kurang Pasti</p>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--danger-fg)]">
                  {formatCleanQty(selectedItem.shortage_qty, 4)} {selectedItem.base_unit_code}
                </p>
              </div>
            </div>

            {selectedItem.has_expired_stock_excluded ? (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 px-3.5 py-2.5 text-xs text-[var(--danger-fg)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  Terdapat{" "}
                  <strong className="font-mono">
                    {formatCleanQty(selectedItem.expired_excluded_qty, 4)} {selectedItem.base_unit_code}
                  </strong>{" "}
                  lot yang akan kedaluwarsa sebelum {formatIndoDateShort(dateTo)} sehingga otomatis dikecualikan.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </DetailDrawer>
    </InventoryTabLayout>
  );
}
