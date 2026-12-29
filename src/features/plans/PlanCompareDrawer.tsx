"use client";

import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { DetailDrawer, ErrorState, SkeletonBlock } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  simulateProductPlan,
  type ProductPlanScenarioDto,
} from "@/lib/product-studio-api";
import { formatPct, formatRp, formToSimulatePayload, scenarioToForm } from "./plan-helpers";

interface PlanCompareDrawerProps {
  open: boolean;
  planCode: string;
  scenarios: ProductPlanScenarioDto[];
  auth: TenantAuthOptions;
  onClose: () => void;
}

type CompareRow = Record<string, unknown> & { id: string; metric: string };

export function PlanCompareDrawer({
  open,
  planCode,
  scenarios,
  auth,
  onClose,
}: PlanCompareDrawerProps) {
  const results = useQueries({
    queries: scenarios.map((sc) => ({
      queryKey: ["tenant", "plan-compare-sim", auth.tenantId, sc.id, sc.lines.length],
      queryFn: () => simulateProductPlan(auth, formToSimulatePayload(planCode, scenarioToForm(sc))),
      enabled: open && sc.lines.length > 0 && Boolean(auth.token && auth.tenantId),
    })),
  });

  const anyLoading = results.some((r) => r.isLoading);
  const firstError = results.find((r) => r.isError);

  const rows: CompareRow[] = useMemo(() => {
    const rowFor = (
      id: string,
      metric: string,
      pick: (sc: ProductPlanScenarioDto, idx: number) => string,
    ): CompareRow => {
      const rec: CompareRow = { id, metric };
      scenarios.forEach((sc, idx) => {
        rec[`s_${sc.id}`] = pick(sc, idx);
      });
      return rec;
    };
    return [
      rowFor("hpp_active", "HPP Aktif / Unit", (sc, idx) => {
        const d = results[idx]?.data?.data;
        if (sc.lines.length === 0) return "Belum ada bahan";
        return d ? `${formatRp(d.active_hpp_unit_low)} – ${formatRp(d.active_hpp_unit_high)}` : "—";
      }),
      rowFor("hpp_band", "Sensitivitas Best–Worst", (_sc, idx) => {
        const d = results[idx]?.data?.data;
        return d ? `${formatRp(d.best_case_hpp_unit_low)} – ${formatRp(d.worst_case_hpp_unit_high)}` : "—";
      }),
      rowFor("sell_target", "Target Harga Jual", (sc) =>
        `${formatRp(sc.selling_price_low)} – ${formatRp(sc.selling_price_high)}`,
      ),
      rowFor("profit_unit", "Rentang Laba Aktif / Unit", (_sc, idx) => {
        const d = results[idx]?.data?.data;
        return d ? `${formatRp(d.net_profit_unit_low)} – ${formatRp(d.net_profit_unit_high)}` : "—";
      }),
      rowFor("margin_pct", "Margin Aktif (%)", (_sc, idx) => {
        const d = results[idx]?.data?.data;
        return d ? `${formatPct(d.net_margin_pct_low)} – ${formatPct(d.net_margin_pct_high)}` : "—";
      }),
      rowFor("weight_100g", "Neto / Unit & Biaya/100g", (_sc, idx) => {
        const d = results[idx]?.data?.data;
        return d ? `${Number(d.net_weight_grams_per_unit).toFixed(0)} g · ${formatRp(d.cost_per_100g_active)}` : "—";
      }),
    ];
  }, [scenarios, results]);

  const columns: CraftTableProps<CompareRow>["columns"] = useMemo(
    () => [
      {
        key: "metric",
        label_id: "Metrik Kelayakan",
        label_en: "Metric",
        render: (v) => <span className="text-xs font-semibold text-[var(--text-muted)]">{String(v ?? "")}</span>,
      },
      ...scenarios.map((sc) => ({
        key: `s_${sc.id}`,
        label_id: sc.is_default ? `${sc.name} (Default)` : sc.name,
        label_en: sc.name,
        render: (v: unknown) => (
          <span className="font-mono text-xs font-bold tabular-nums text-[var(--text)]">
            {String(v ?? "—")}
          </span>
        ),
      })),
    ],
    [scenarios],
  );

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      title="Perbandingan Multi-Skenario"
      subtitle="Seluruh angka dihitung ulang oleh server dari harga referensi, PO 180 hari, & penawaran supplier aktif."
    >
      {firstError ? (
        <ErrorState
          message={firstError.error instanceof Error ? firstError.error.message : "Gagal menghitung perbandingan."}
          onRetry={() => results.forEach((r) => void r.refetch())}
        />
      ) : anyLoading ? (
        <SkeletonBlock className="h-64 w-full rounded-xl" />
      ) : (
        <CraftTable<CompareRow>
          tableId="product-plan-scenario-compare"
          tier="basic"
          language="id"
          data={rows}
          columns={columns}
          emptyMessage="Belum ada skenario untuk dibandingkan."
        />
      )}
    </DetailDrawer>
  );
}
