"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ContextualGuideBanner,
  CraftDateInput,
  ErrorState,
  InfoTooltip,
  ItemThumbnail,
  RowActions,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import type { ProductionPermissionsState } from "@/hooks/useProductionPermissions";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import type { TenantAuthOptions } from "@/lib/api-client";
import { addDaysToIsoDate, formatIndoDateShort } from "@/lib/date-utils";
import { getMaterialShortages, type MaterialShortageItemDto } from "@/lib/f4-production-api";
import { InventoryTabLayout } from "@/features/inventory/InventoryTabLayout";
import { ShortageChartCard } from "./ShortageChartCard";
import { ShortageDetailDrawer } from "./ShortageDetailDrawer";
import { buildPurchasePrefillHref, buildShortageBadge, formatCleanQty } from "./production-utils";

type ShortageRow = MaterialShortageItemDto & Record<string, unknown>;
const PRESETS = [7, 14, 30] as const;

export function ShortageBoardTab({
  auth,
  perms,
}: {
  auth: TenantAuthOptions;
  perms: ProductionPermissionsState;
}) {
  const { todayIso } = useTenantTimezone(auth);
  const { activeOutletId, activeOutlet, isError: outletErr, errorMessage: outletErrMsg, refetch: refetchOutlets } =
    useActiveOutlet();
  const [dateFrom, setDateFrom] = useState(todayIso);
  const [dateTo, setDateTo] = useState(() => addDaysToIsoDate(todayIso, 7));
  const [activePreset, setActivePreset] = useState<number | null>(7);
  const [selectedItem, setSelectedItem] = useState<MaterialShortageItemDto | null>(null);

  useEffect(() => {
    if (activePreset !== null) {
      setDateFrom(todayIso);
      setDateTo(addDaysToIsoDate(todayIso, activePreset));
    }
  }, [todayIso, activePreset]);

  const shortageQ = useQuery({
    queryKey: ["tenant", "material-shortages", auth.tenantId, activeOutletId, dateFrom, dateTo],
    queryFn: () => getMaterialShortages(auth, activeOutletId, dateFrom, dateTo),
    enabled: Boolean(auth.token && auth.tenantId && dateFrom && dateTo),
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
                  ? `Dari ${data.in_production_order_count} PO dalam produksi`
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
            {outletErr ? (
              <ErrorState
                message={outletErrMsg ?? "Gagal memuat daftar outlet."}
                onRetry={() => void refetchOutlets()}
              />
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 py-2 text-xs">
                <span className="text-[var(--text-muted)]">Cakupan</span>
                <span className="font-semibold text-[var(--text)]">
                  {activeOutlet ? activeOutlet.name : `Semua Outlet (${data?.outlet_count ?? "—"})`}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              {PRESETS.map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    setActivePreset(days);
                    setDateFrom(todayIso);
                    setDateTo(addDaysToIsoDate(todayIso, days));
                  }}
                  className={`flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                    activePreset === days
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)]/50"
                  }`}
                >
                  {days} Hr
                </button>
              ))}
            </div>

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
                onChange={(v) => {
                  setActivePreset(null);
                  setDateFrom(v);
                }}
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
                onChange={(v) => {
                  setActivePreset(null);
                  setDateTo(v);
                }}
              />
            </div>
          </div>

          <ContextualGuideBanner
            storageKey="shortage-board"
            title="Cara Membaca Shortage Board"
            summary="Membandingkan kebutuhan bahan PO (resep, sub-recipe 1-level & modifier ON_PRODUCTION) secara kronologis terhadap lot belum kedaluwarsa per tanggal ambil."
            compact
            items={[
              {
                term: "Batch Parsial",
                description:
                  "Jika PO 5 box sudah diproduksi 2 box dalam batch Selesai, sisa kebutuhan dihitung tepat 3 box.",
              },
              {
                term: "Cutoff Kronologis",
                description:
                  "Lot kedaluwarsa sebelum tanggal ambil PO otomatis tidak dipakai untuk PO tanggal tersebut.",
              },
              {
                term: "Substitusi M:N",
                description:
                  "Klik baris untuk melihat kandidat bahan pengganti beserta stok aktif & daftar PO pemicu.",
              },
            ]}
          />
        </>
      }
    >
      {shortageQ.isError ? (
        <ErrorState message={shortageQ.error.message} onRetry={() => void shortageQ.refetch()} />
      ) : null}

      <ShortageChartCard items={items} />

      <SectionCard
        title="Daftar Kebutuhan Bahan Pre-Order"
        subtitle={`Rentang ambil ${formatIndoDateShort(dateFrom)} – ${formatIndoDateShort(dateTo)}`}
        aside={<StatusBadge label={`${items.length} Bahan`} tone="neutral" />}
        className="space-y-4"
      >
        <CraftTable<ShortageRow>
          tableId="tenant-shortage-board"
          tier="enterprise"
          language="id"
          data={items as ShortageRow[]}
          isLoading={shortageQ.isLoading}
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
                      {row.contributing_orders.length > 0 ? ` · ${row.contributing_orders.length} PO` : ""}
                      {row.substitution_candidates.length > 0 ? " · Ada Sub" : ""}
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
                        content={`Ada ${formatCleanQty(row.expired_excluded_qty, 4)} ${row.base_unit_code} stok yang kedaluwarsa sebelum tanggal ambil PO sehingga tidak dihitung layak pakai.`}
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
                <div className="text-right">
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      Number(row.shortage_qty) > 0 ? "text-[var(--danger-fg)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {formatCleanQty(row.shortage_qty, 4)} {row.base_unit_code}
                  </span>
                  {Number(row.shortage_qty) > 0 ? (
                    <div className="mt-0.5">
                      <Link
                        href={buildPurchasePrefillHref(
                          row.inventory_item_id,
                          row.shortage_qty,
                          activeOutletId ?? undefined,
                        )}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[10px] font-semibold text-[var(--primary)] hover:underline"
                      >
                        + Beli Stok
                      </Link>
                    </div>
                  ) : null}
                </div>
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
      </SectionCard>

      <ShortageDetailDrawer
        item={selectedItem}
        sourceWarehouseName={data?.source_warehouse_name ?? "—"}
        outletId={activeOutletId ?? undefined}
        dateTo={dateTo}
        canViewCosts={perms.canViewCosts}
        onClose={() => setSelectedItem(null)}
      />
    </InventoryTabLayout>
  );
}
