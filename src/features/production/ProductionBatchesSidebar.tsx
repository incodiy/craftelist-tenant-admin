"use client";

import { ContextualGuideBanner, formatIdr, StatCard } from "@craftelist/ui/primitives";
import type { ProductionBatchSummaryDto } from "@/lib/f4-production-api";
import { ProductionSummaryChart } from "./ProductionSummaryChart";

export function ProductionBatchesSidebar({
  summary,
  totalBatches,
  activeCount,
  completedCount,
  failedCount,
  canViewCosts,
  loading,
}: {
  summary?: ProductionBatchSummaryDto;
  totalBatches: number;
  activeCount: number;
  completedCount: number;
  failedCount: number;
  canViewCosts: boolean;
  loading: boolean;
}) {
  const totalMatCost = summary?.total_completed_material_cost ?? null;
  const totalWasteCost = summary?.total_waste_expense ?? null;
  const wasteNumeric = totalWasteCost ? Number(totalWasteCost) : 0;

  return (
    <>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
        <StatCard
          label="Total Batch"
          value={totalBatches}
          subtitle={`${activeCount} terjadwal / berjalan`}
          tone="neutral"
          loading={loading}
        />
        <StatCard
          label="Batch Selesai"
          value={completedCount}
          subtitle={
            canViewCosts && totalMatCost !== null
              ? `Total bahan: ${formatIdr(totalMatCost)}`
              : "Biaya: Terkunci (RBAC)"
          }
          tone="success"
          loading={loading}
        />
        <StatCard
          label="Gagal Total (Waste)"
          value={failedCount}
          subtitle={
            canViewCosts && totalWasteCost !== null
              ? `Beban waste: ${formatIdr(totalWasteCost)}`
              : "Biaya: Terkunci (RBAC)"
          }
          tone={wasteNumeric > 0 ? "danger" : "neutral"}
          pulse={failedCount > 0}
          loading={loading}
        />
      </div>

      {summary ? <ProductionSummaryChart summary={summary} /> : null}

      <ContextualGuideBanner
        storageKey="production-batches"
        title="Panduan Batch Produksi"
        summary="Mengelola produksi dapur dengan pemotongan stok bahan otomatis FEFO (mendukung gudang dapur pusat) dan pencatatan Direct COGS Aktual."
        compact
        items={[
          {
            term: "Alur Status",
            description:
              "Terjadwal → Sedang Jalan → Selesai (menerbitkan lot hasil) atau Gagal Total (hasil = 0).",
          },
          {
            term: "Actual Yield = 0",
            description:
              "100% biaya bahan dibukukan satu kali ke Beban Waste produksi tanpa duplikasi write-off lot.",
          },
          {
            term: "Modifier ON_PRODUCTION",
            description:
              "Biaya topping khusus PO dicatat terpisah agar HPP/unit lot barang jadi generik tetap akurat.",
          },
        ]}
      />
    </>
  );
}
