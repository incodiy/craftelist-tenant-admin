"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ContextualGuideBanner,
  CraftSelect,
  ErrorState,
  FeedbackBanner,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  MoneyText,
  RowActions,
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
  getInventoryLotsSummary,
  listInventoryLots,
  type InventoryLotDto,
} from "@/lib/f4-api";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  compareDecimalStringsSafe,
  formatCostOrLocked,
  formatQty,
  getExpiryState,
  LOT_SOURCE_META,
  TEMP_ZONE_LABEL,
  type FeedbackState,
} from "./inventory-labels";
import { LotDetailDrawer } from "./LotDetailDrawer";
import { LotWriteOffDrawer } from "./LotWriteOffDrawer";

type LotRow = InventoryLotDto & Record<string, unknown>;

export function InventoryLotsTab({ auth }: { auth: TenantAuthOptions }) {
  const { activeOutletId, outletIdParam, errorMessage: outletRefErr, refetch: refetchOutlets } =
    useActiveOutlet();
  const { todayIso } = useTenantTimezone(auth);
  const [expDays, setExpDays] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "expiring" | "expired" | "empty" | "conflict">("");
  const [searchTerm, setSearchTerm] = useState("");
  const [hideEmpty, setHideEmpty] = useState(true);
  const [detailLotId, setDetailLotId] = useState<string | null>(null);
  const [woTarget, setWoTarget] = useState<InventoryLotDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const whQ = useQuery({
    queryKey: ["tenant", "masters", "warehouses", auth.tenantId],
    queryFn: () =>
      tenantRequest<{ id: string; name: string; outlet_id?: string }[]>(
        "/masters/warehouses?page=1&per_page=100",
        { method: "GET" },
        auth,
      ),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const summaryQ = useQuery({
    queryKey: ["tenant", "inventory-lots-summary", auth.tenantId, activeOutletId ?? "all"],
    queryFn: () => getInventoryLotsSummary(auth, outletIdParam),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const lotsQ = useQuery({
    queryKey: [
      "tenant",
      "inventory-lots",
      auth.tenantId,
      activeOutletId ?? "all",
      warehouseId,
      sourceType,
      statusFilter,
      searchTerm,
      hideEmpty,
      expDays,
    ],
    queryFn: () =>
      listInventoryLots(auth, {
        page: 1,
        perPage: 100,
        outletId: outletIdParam,
        warehouseId: warehouseId || undefined,
        sourceType: sourceType || undefined,
        status: statusFilter || undefined,
        search: searchTerm.trim() || undefined,
        hideEmpty,
        expiringWithinDays: expDays ? Number(expDays) : undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const lots = lotsQ.data?.data ?? [];
  const summary = summaryQ.data?.data;
  const costVisible = summary?.cost_visible ?? lots[0]?.cost_visible ?? true;
  const warehouses = (whQ.data?.data ?? []).filter(
    (w) => !outletIdParam || w.outlet_id === outletIdParam,
  );
  const problemCount = (summary?.expired_count ?? 0) + (summary?.conflict_count ?? 0);

  const filterChips = useMemo(() => {
    const purCnt = lots.filter((l) => l.source_type === "PURCHASE").length;
    const prodCnt = lots.filter((l) => l.source_type === "PRODUCTION").length;
    const trfCnt = lots.filter((l) => l.source_type === "TRANSFER").length;
    const expCnt = lots.filter(
      (l) =>
        compareDecimalStringsSafe(l.qty_remaining, "0") > 0 &&
        getExpiryState(l.expiry_date, todayIso).kind === "expired",
    ).length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: lots.length, filterFn: () => true },
      ...(expCnt > 0
        ? [
            {
              id: "EXPIRED",
              label_id: "Kedaluwarsa",
              label_en: "Expired",
              count: expCnt,
              filterFn: (r: LotRow) =>
                compareDecimalStringsSafe(r.qty_remaining, "0") > 0 &&
                getExpiryState(r.expiry_date, todayIso).kind === "expired",
            },
          ]
        : []),
      ...(purCnt > 0
        ? [{ id: "PURCHASE", label_id: "Pembelian", label_en: "Purchase", count: purCnt, filterFn: (r: LotRow) => r.source_type === "PURCHASE" }]
        : []),
      ...(prodCnt > 0
        ? [{ id: "PRODUCTION", label_id: "Produksi", label_en: "Production", count: prodCnt, filterFn: (r: LotRow) => r.source_type === "PRODUCTION" }]
        : []),
      ...(trfCnt > 0
        ? [{ id: "TRANSFER", label_id: "Transfer", label_en: "Transfer", count: trfCnt, filterFn: (r: LotRow) => r.source_type === "TRANSFER" }]
        : []),
    ];
  }, [lots, todayIso]);

  const totalValueLabel = formatCostOrLocked(
    summary?.total_remaining_value,
    summary?.cost_visible ?? costVisible,
    formatIdr,
  );
  const affectedValueLabel = formatCostOrLocked(
    summary?.affected_value,
    summary?.cost_visible ?? costVisible,
    formatIdr,
  );

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
            <StatCard
              label="Lot Aktif Tersisa"
              value={summary?.active_lots ?? 0}
              subtitle={`dari ${summary?.total_lots ?? 0} total lot`}
              tone="neutral"
              loading={summaryQ.isLoading}
            />
            <StatCard
              label="Total Nilai Stok"
              value={totalValueLabel}
              subtitle={costVisible ? "Valuasi FEFO server-side" : "Nominal terkunci (RBAC)"}
              tone="primary"
              loading={summaryQ.isLoading}
            />
            <StatCard
              label="Kedaluwarsa / Konflik"
              value={problemCount}
              subtitle={
                problemCount > 0
                  ? costVisible
                    ? `Nilai terdampak ${affectedValueLabel}`
                    : `${summary?.expired_count ?? 0} exp · ${summary?.conflict_count ?? 0} konflik`
                  : "Tidak ada lot bermasalah"
              }
              tone={problemCount > 0 ? "danger" : "success"}
              pulse={problemCount > 0}
              loading={summaryQ.isLoading}
            />
          </div>

          <SurfaceCard className="space-y-3 p-3.5">
            <div className="space-y-1.5">
              <label htmlFor="lot-server-search" className="block text-xs font-semibold text-[var(--text)]">
                Cari di Server (Lot / SKU)
              </label>
              <input
                id="lot-server-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Kode lot, SKU, atau lokasi..."
                className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
              />
            </div>
            <CraftSelect
              id="lot-warehouse-filter"
              label="Gudang"
              value={warehouseId}
              onChange={setWarehouseId}
              options={[
                { value: "", label: "Semua Gudang" },
                ...warehouses.map((w) => ({ value: w.id, label: w.name })),
              ]}
            />
            <CraftSelect
              id="lot-source-filter"
              label="Asal Lot"
              value={sourceType}
              onChange={setSourceType}
              options={[
                { value: "", label: "Semua Asal" },
                { value: "PURCHASE", label: "Pembelian" },
                { value: "PRODUCTION", label: "Produksi" },
                { value: "TRANSFER", label: "Transfer Masuk" },
                { value: "ADJUSTMENT", label: "Penyesuaian / Opname" },
              ]}
            />
            <CraftSelect
              id="lot-status-filter"
              label="Status Lot"
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as typeof statusFilter)}
              options={[
                { value: "", label: "Semua Status" },
                { value: "active", label: "Aktif (Layak Pakai)" },
                { value: "expiring", label: "Segera Kedaluwarsa (≤ 7 Hari)" },
                { value: "expired", label: "Kedaluwarsa" },
                { value: "conflict", label: "Konflik Stok Negatif" },
                { value: "empty", label: "Habis (0)" },
              ]}
            />
            <div className="space-y-1.5">
              <label htmlFor="lot-exp-days" className="block text-xs font-semibold text-[var(--text)]">
                Kedaluwarsa ≤ N Hari
              </label>
              <input
                id="lot-exp-days"
                value={expDays}
                onChange={(e) => setExpDays(e.target.value)}
                type="number"
                min={0}
                placeholder="Mis. 7"
                className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={hideEmpty}
                onChange={(e) => setHideEmpty(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Sembunyikan lot habis (0)
            </label>
          </SurfaceCard>

          <ContextualGuideBanner
            storageKey="lots-fefo"
            title="Apa itu Lot FEFO & Write-Off?"
            summary="Melacak setiap batch bahan maupun produk jadi beserta tanggal kedaluwarsa dan harga beli aslinya agar stok segar dan akurat."
            compact
            defaultOpen
            items={[
              { term: "FEFO (First Expired, First Out)", description: "Stok paling cepat kedaluwarsa dipotong lebih dulu saat produksi atau penjualan." },
              { term: "Write-Off (Hapus Stok)", description: "Mencatat pembuangan stok basi/rusak via laci samping agar tidak ikut terpakai." },
              { term: "Nilai Sisa", description: "Sisa Qty × Biaya Aktual per satuan dasar." },
            ]}
          />
        </>
      }
    >
      {outletRefErr ? (
        <ErrorState message={outletRefErr} onRetry={refetchOutlets} />
      ) : null}
      {summaryQ.isError ? (
        <ErrorState message={summaryQ.error.message} onRetry={() => void summaryQ.refetch()} />
      ) : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {lotsQ.isError ? <ErrorState message={lotsQ.error.message} onRetry={() => void lotsQ.refetch()} /> : null}

      <CraftTable<LotRow>
        tableId="tenant-inventory-lots"
        tier="enterprise"
        language="id"
        data={lots as LotRow[]}
        isLoading={lotsQ.isLoading}
        searchPlaceholder="Filter cepat hasil halaman ini..."
        emptyMessage="Belum ada lot persediaan sesuai filter."
        enableExport
        exportFilename="craftelist-inventory-lots"
        enableColumnToggle
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        filterChips={filterChips}
        onRowClick={(row) => setDetailLotId(row.id)}
        onRefresh={() => {
          void lotsQ.refetch();
          void summaryQ.refetch();
        }}
        columns={[
          {
            key: "lot_code",
            label_id: "Lot & Bahan / Produk",
            label_en: "Lot & Item",
            sortable: true,
            render: (_v, row) => (
              <div className="flex items-center gap-3">
                <ItemThumbnail src={row.image_url} alt={row.item_name} itemType={row.item_type} size="md" />
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.lot_code}</p>
                  <p className="truncate text-xs font-medium text-[var(--text)]">
                    {row.item_name}{" "}
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">({row.item_sku})</span>
                  </p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">
                    {row.storage_location_name} · {row.outlet_name}
                  </p>
                </div>
              </div>
            ),
          },
          {
            key: "source_type",
            label_id: "Asal Lot",
            label_en: "Source",
            sortable: true,
            filterType: "select",
            render: (_v, row) => {
              const meta = LOT_SOURCE_META[row.source_type] ?? { label: row.source_type, tone: "info" as StatusTone };
              return (
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge
                    label={row.has_negative_conflict ? "Konflik Stok" : meta.label}
                    tone={row.has_negative_conflict ? "danger" : meta.tone}
                    dot
                  />
                  {row.source_ref_code ? (
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">{row.source_ref_code}</span>
                  ) : null}
                </div>
              );
            },
          },
          {
            key: "qty_remaining",
            label_id: "Sisa Qty",
            label_en: "Remaining",
            align: "right",
            sortable: true,
            render: (_v, row) => (
              <div className="flex flex-col items-end gap-0.5">
                <div className="flex items-center gap-1">
                  <span className="font-mono text-xs font-bold text-[var(--text)] tabular-nums">
                    {formatQty(row.qty_remaining, row.base_unit_code)}
                  </span>
                  <InfoTooltip
                    align="right"
                    title="Rincian Kuantitas Lot"
                    content={`Tersisa ${formatQty(row.qty_remaining, row.base_unit_code)} dari qty awal ${formatQty(row.qty_initial, row.base_unit_code)} (${row.base_unit_name}). Disimpan di ${row.storage_location_name}${row.temperature_zone ? ` — ${TEMP_ZONE_LABEL[row.temperature_zone] ?? row.temperature_zone}` : ""}.`}
                  />
                </div>
                <span className="text-[10px] text-[var(--text-muted)]">
                  dari {formatQty(row.qty_initial, row.base_unit_code)}
                </span>
              </div>
            ),
          },
          {
            key: "remaining_value",
            label_id: "Nilai Sisa",
            label_en: "Value",
            align: "right",
            sortable: true,
            render: (_v, row) => (
              <div className="flex flex-col items-end gap-0.5">
                {row.cost_visible && row.remaining_value != null && row.actual_unit_cost != null ? (
                  <>
                    <div className="flex items-center gap-1">
                      <MoneyText value={row.remaining_value} />
                      <InfoTooltip
                        align="right"
                        title="Cara Hitung Nilai Sisa"
                        content={`${formatQty(row.qty_remaining, row.base_unit_code)} × ${formatIdr(row.actual_unit_cost)}/${row.base_unit_code} ≈ ${formatIdr(row.remaining_value)}. Nilai awal batch: ${formatCostOrLocked(row.initial_total_value, row.cost_visible, formatIdr)}.`}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                      {formatIdr(row.actual_unit_cost)}/{row.base_unit_code}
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
          {
            key: "received_date",
            label_id: "Tgl. Masuk",
            label_en: "Received",
            sortable: true,
            render: (_v, row) => (
              <span className="font-mono text-xs text-[var(--text)] tabular-nums">
                {formatIndoDateShort(row.received_date)}
              </span>
            ),
          },
          {
            key: "expiry_date",
            label_id: "Kedaluwarsa",
            label_en: "Expiry",
            sortable: true,
            render: (_v, row) => {
              const exp = getExpiryState(row.expiry_date, todayIso);
              const hasQty = compareDecimalStringsSafe(row.qty_remaining, "0") > 0;
              return (
                <div className="flex flex-col items-start gap-1">
                  <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {formatIndoDateShort(row.expiry_date)}
                  </span>
                  {exp.kind === "expired" && hasQty ? (
                    <StatusBadge label={`Kedaluwarsa (${exp.label})`} tone="danger" />
                  ) : null}
                  {exp.kind === "soon" && hasQty ? (
                    <StatusBadge label={exp.label} tone="warning" />
                  ) : null}
                </div>
              );
            },
          },
        ]}
        actions={(row) => (
          <RowActions
            onView={() => setDetailLotId(row.id)}
            viewLabel="Lihat silsilah & riwayat mutasi lot"
            primaryAction={
              compareDecimalStringsSafe(row.qty_remaining, "0") > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setWoTarget(row);
                  }}
                  className="h-8 rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-bg)]/40 px-2.5 text-[11px] font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                >
                  Write-Off
                </button>
              ) : null
            }
          />
        )}
      />

      <LotDetailDrawer
        auth={auth}
        lotId={detailLotId}
        todayIso={todayIso}
        onClose={() => setDetailLotId(null)}
        onRequestWriteOff={(lotId) => {
          const hit = lots.find((l) => l.id === lotId);
          if (hit) setWoTarget(hit);
        }}
      />

      <LotWriteOffDrawer
        auth={auth}
        lot={woTarget}
        todayIso={todayIso}
        onClose={() => setWoTarget(null)}
        onSuccess={(msg) => setFeedback({ kind: "success", text: msg })}
      />
    </InventoryTabLayout>
  );
}
