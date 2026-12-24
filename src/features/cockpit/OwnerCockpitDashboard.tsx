"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  fetchOwnerCockpit,
  type CockpitAlertItem,
  type OutletCockpitSummary,
  type TopSkuProfit,
} from "@/lib/f6b-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type OutletRow = OutletCockpitSummary & Record<string, unknown>;
type SkuRow = TopSkuProfit & Record<string, unknown>;

function alertTargetHref(category: string): string {
  if (category === "MARGIN_EROSION") return "/hpp-simulator";
  if (category === "PO_MATERIAL_SHORTAGE") return "/production";
  return "/inventory";
}

const OUTLET_COLUMNS: CraftTableProps<OutletRow>["columns"] = [
  { key: "outlet_code", label_id: "Kode", label_en: "Code" },
  { key: "outlet_name", label_id: "Cabang", label_en: "Outlet" },
  {
    key: "is_open",
    label_id: "Status",
    label_en: "Status",
    render: (v) => (
      <StatusBadge label={v ? "Buka" : "Tutup"} tone={v ? "success" : "neutral"} />
    ),
  },
  {
    key: "today_revenue",
    label_id: "Omzet Hari Ini",
    label_en: "Today Revenue",
    render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />,
  },
  {
    key: "today_orders_count",
    label_id: "Order Selesai",
    label_en: "Completed",
    render: (v) => <span className="font-mono tabular-nums">{String(v ?? 0)}</span>,
  },
  {
    key: "po_receivables",
    label_id: "Piutang PO",
    label_en: "PO Receivables",
    render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />,
  },
  {
    key: "active_shifts_count",
    label_id: "Shift Aktif",
    label_en: "Open Shifts",
    render: (v) => <span className="font-mono tabular-nums">{String(v ?? 0)}</span>,
  },
];

const SKU_COLUMNS: CraftTableProps<SkuRow>["columns"] = [
  { key: "sku_code", label_id: "SKU", label_en: "SKU" },
  { key: "variant_name", label_id: "Varian", label_en: "Variant" },
  {
    key: "qty_sold",
    label_id: "Terjual (30h)",
    label_en: "Sold (30d)",
    render: (v) => <span className="font-mono tabular-nums">{Number(v ?? 0).toLocaleString("id-ID")}</span>,
  },
  {
    key: "gross_revenue",
    label_id: "Omzet",
    label_en: "Revenue",
    render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />,
  },
  {
    key: "gross_profit",
    label_id: "Laba Kotor",
    label_en: "Gross Profit",
    render: (v) => (
      <MoneyText value={String(v ?? "0")} className="font-mono font-semibold text-emerald-700 tabular-nums" />
    ),
  },
];

export function OwnerCockpitDashboard() {
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const [outletId, setOutletId] = useState("");
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const isOwner = activeRole === "OWNER";
  const auth = { token: accessToken, tenantId: activeTenantId };

  const query = useQuery({
    queryKey: ["owner-cockpit", activeTenantId, outletId],
    queryFn: () => fetchOwnerCockpit(auth, outletId || undefined),
    enabled: Boolean(accessToken && activeTenantId && isOwner),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-xl space-y-4 p-6">
        <EmptyState
          title="Sesi Craftelist belum aktif"
          description="Masuk dengan akun bakery Anda untuk membuka Owner Cockpit dan operasional harian."
        />
        <Link href="/login" className="inline-block text-sm font-semibold text-[var(--primary)] underline">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  if (!isOwner) {
    return (
      <div className="space-y-4">
        <SurfaceCard className="space-y-2 p-6">
          <StatusBadge label={`Peran Aktif: ${activeRole || "STAF"}`} tone="info" />
          <h1 className="text-2xl font-bold">Workspace Operasional Craftelist</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Owner Cockpit memuat arus kas PRIBADI dan profitabilitas lintas outlet yang dibatasi khusus OWNER (ADR-016). Gunakan pintasan operasional berikut:
          </p>
        </SurfaceCard>
        <div className="grid gap-3 sm:grid-cols-3">
          <Link href="/pos" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 font-semibold hover:border-[var(--primary)]">Buka Web POS →</Link>
          <Link href="/orders" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 font-semibold hover:border-[var(--primary)]">Pesanan &amp; PO →</Link>
          <Link href="/production" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 font-semibold hover:border-[var(--primary)]">Produksi &amp; Stok →</Link>
        </div>
      </div>
    );
  }

  if (query.isLoading) return <SkeletonBlock className="h-64 w-full" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;

  const data = query.data?.data;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Owner Cockpit Lintas Outlet</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Ringkasan eksekutif real-time per {data.as_of_date} (PRD-F-21).
          </p>
        </div>
        <select
          aria-label="Filter Outlet Cockpit"
          value={outletId}
          onChange={(e) => setOutletId(e.target.value)}
          className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
        >
          <option value="">Semua Outlet ({data.outlets.length})</option>
          {data.outlets.map((o) => (
            <option key={o.outlet_id} value={o.outlet_id}>{o.outlet_name}</option>
          ))}
        </select>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Omzet Bersih Hari Ini</p>
          <MoneyText value={data.today_revenue} className="mt-1 block font-mono text-xl font-bold tabular-nums" />
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Kas Masuk Riil: <MoneyText value={data.today_cash_in} className="font-mono tabular-nums" />
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Piutang Pre-Order Aktif</p>
          <MoneyText value={data.po_receivables} className="mt-1 block font-mono text-xl font-bold tabular-nums" />
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Titipan DP PO: <MoneyText value={data.po_deposit_liability} className="font-mono tabular-nums" />
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Kas Keluar Bulan Ini (BISNIS vs PRIBADI)</p>
          <MoneyText value={data.business_cash_out_month} className="mt-1 block font-mono text-xl font-bold tabular-nums" />
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            PRIBADI (Owner Draw): <MoneyText value={data.personal_cash_out} className="font-mono tabular-nums" />
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Peringatan Aktif &amp; Hutang Supplier</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums">{data.active_alerts_count} Alert</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Hutang TEMPO: <MoneyText value={data.supplier_payables_due} className="font-mono tabular-nums" />
          </p>
        </SurfaceCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <SurfaceCard className="space-y-3 p-4">
          <h2 className="text-base font-bold">Kinerja Per Outlet</h2>
          <CraftTable<OutletRow>
            tableId="owner-cockpit-outlets"
            tier="enterprise"
            language="id"
            data={data.outlets as OutletRow[]}
            columns={OUTLET_COLUMNS}
          />
        </SurfaceCard>

        <SurfaceCard className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Peringatan Mendesak</h2>
            <StatusBadge
              label={`${data.active_alerts_count} aktif`}
              tone={data.active_alerts_count > 0 ? "warning" : "success"}
            />
          </div>
          {data.urgent_alerts.length === 0 ? (
            <EmptyState title="Tidak ada peringatan mendesak" description="Stok, lot FEFO, dan margin dalam kondisi aman." />
          ) : (
            <ul className="space-y-2 text-xs">
              {data.urgent_alerts.map((al: CockpitAlertItem, idx: number) => (
                <li key={`${al.entity_id}-${idx}`}>
                  <Link
                    href={alertTargetHref(al.category)}
                    className="block rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-2.5 transition hover:border-[var(--primary)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{al.title}</span>
                      <StatusBadge label={al.severity} tone={al.severity === "CRITICAL" ? "danger" : "warning"} />
                    </div>
                    <p className="mt-0.5 text-[var(--text-muted)]">{al.message}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SurfaceCard>
      </div>

      <SurfaceCard className="space-y-3 p-4">
        <h2 className="text-base font-bold">Top 5 SKU Paling Menguntungkan (30 Hari Terakhir)</h2>
        {data.top_skus.length === 0 ? (
          <EmptyState title="Belum ada penjualan selesai" description="Selesaikan transaksi POS atau PO untuk melihat peringkat profit SKU." />
        ) : (
          <CraftTable<SkuRow>
            tableId="owner-cockpit-top-skus"
            tier="enterprise"
            language="id"
            data={data.top_skus as SkuRow[]}
            columns={SKU_COLUMNS}
          />
        )}
      </SurfaceCard>
    </div>
  );
}
