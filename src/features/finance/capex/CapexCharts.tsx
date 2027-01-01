"use client";

import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState, formatIdr, InfoTooltip, SurfaceCard } from "@craftelist/ui/primitives";
import type { CapexSummaryDto } from "@/lib/capex-api";

function fmtAxisShort(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${Math.round(v / 1_000)}rb`;
  return String(v);
}

export function CapexCharts({
  summary,
  onSelectCategory,
}: {
  summary: CapexSummaryDto;
  onSelectCategory: (categoryId: string | null) => void;
}) {
  const catData = summary.by_category.map((c) => ({
    id: c.category_id ?? null,
    name: c.category_name,
    shortName: c.category_name.length > 18 ? `${c.category_name.slice(0, 17)}…` : c.category_name,
    assetCount: c.asset_count,
    totalCost: Number(c.total_cost),
    nbv: Number(c.net_book_value),
  }));

  const projData = summary.projection_12m.map((p) => ({
    label: p.period_label.slice(2),
    fullLabel: p.period_label,
    monthlyDep: Number(p.monthly_depreciation),
    nbv: Number(p.projected_nbv),
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Investasi vs Nilai Buku per Kategori
              <InfoTooltip
                title="Perbandingan Biaya Perolehan & Nilai Buku"
                content="Menampilkan total biaya beli (akuisisi) dibanding nilai buku bersih setelah akumulasi penyusutan GL untuk setiap kategori aset aktif. Klik batang untuk menyaring tabel Daftar Aset."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Klik batang kategori untuk langsung membuka daftar aset terkait.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--primary)]" /> Perolehan
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--info)]" /> Nilai Buku
            </span>
          </div>
        </div>

        {catData.length === 0 ? (
          <EmptyState title="Belum ada data kategori" description="Catat aset CapEx pertama untuk melihat sebaran kategori." />
        ) : (
          <div className="h-60 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={catData}
                accessibilityLayer={false}
                onClick={(state) => {
                  const idx = Number(state?.activeTooltipIndex);
                  if (!Number.isInteger(idx) || !catData[idx]) return;
                  onSelectCategory(catData[idx].id);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="shortName" tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmtAxisShort} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} width={50} />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload as (typeof catData)[number];
                    return (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs shadow-xl">
                        <p className="mb-1 font-bold text-[var(--text)]">{row.name} ({row.assetCount} aset)</p>
                        <p className="font-mono tabular-nums text-[var(--text)]">Perolehan: {formatIdr(String(row.totalCost))}</p>
                        <p className="font-mono tabular-nums text-[var(--info-fg)]">Nilai Buku: {formatIdr(String(row.nbv))}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="totalCost" fill="var(--primary)" radius={[5, 5, 0, 0]} maxBarSize={26} className="cursor-pointer" />
                <Bar dataKey="nbv" fill="var(--info)" radius={[5, 5, 0, 0]} maxBarSize={26} className="cursor-pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Proyeksi Penyusutan &amp; Nilai Buku (12 Bln)
              <InfoTooltip
                title="Simulasi Penyusutan Garis Lurus 12 Bulan"
                content="Dihitung server-side dari sisa masa manfaat & nilai residu setiap aset aktif (berhenti otomatis pada nilai residu). Tidak mengubah jurnal GL sebelum Anda menjalankan posting bulanan."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Estimasi beban susut bulanan dan penurunan nilai buku bersih.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--warning)]" /> Susut/Bln
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" /> Nilai Buku
            </span>
          </div>
        </div>

        {projData.length === 0 ? (
          <EmptyState title="Belum ada proyeksi" description="Tambahkan masa manfaat aset agar proyeksi 12 bulan tersedia." />
        ) : (
          <div className="h-60 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={projData} accessibilityLayer={false}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmtAxisShort} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} width={50} />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload as (typeof projData)[number];
                    return (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs shadow-xl">
                        <p className="mb-1 font-bold text-[var(--text)]">Periode {row.fullLabel}</p>
                        <p className="font-mono tabular-nums text-[var(--warning-fg)]">Beban Susut: {formatIdr(String(row.monthlyDep))}</p>
                        <p className="font-mono tabular-nums text-[var(--success-fg)]">Nilai Buku: {formatIdr(String(row.nbv))}</p>
                      </div>
                    );
                  }}
                />
                <Area type="monotone" dataKey="nbv" stroke="var(--success)" fill="var(--success)" fillOpacity={0.12} strokeWidth={2} />
                <Bar dataKey="monthlyDep" fill="var(--warning)" radius={[4, 4, 0, 0]} maxBarSize={18} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
