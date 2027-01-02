"use client";

import Link from "next/link";
import { formatIdr, InfoTooltip, SurfaceCard } from "@craftelist/ui/primitives";
import type { PnlAnalyticsDto } from "@/lib/f7-api";
import { computeRatioPct, formatDeltaPct, formatPct } from "@/lib/pnl-utils";

interface StatementLine {
  key: string;
  label: string;
  formula: string;
  basis: string;
  value: string;
  prevValue?: string;
  emphasis?: "normal" | "subtotal" | "total" | "minus" | "plus";
  href?: string;
  hrefLabel?: string;
}

function deltaBadgeClass(cur: string, prev: string | undefined, inverseGood: boolean): string {
  if (prev === undefined) return "text-[var(--text-muted)]";
  const diff = (Number(cur) || 0) - (Number(prev) || 0);
  if (diff === 0) return "text-[var(--text-muted)]";
  const isGood = inverseGood ? diff < 0 : diff > 0;
  return isGood ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]";
}

function rowDeltaText(cur: string, prev: string | undefined): string {
  if (prev === undefined) return "—";
  const p = Number(prev) || 0;
  const c = Number(cur) || 0;
  if (p === 0) return c === 0 ? "0,0%" : "Baru";
  return formatDeltaPct(String(((c - p) / Math.abs(p)) * 100));
}

export function PnlStatementCard({
  analytics,
  compareEnabled,
}: {
  analytics: PnlAnalyticsDto;
  compareEnabled: boolean;
}) {
  const cur = analytics.current;
  const prev = compareEnabled ? analytics.previous : null;
  const qs = `date_from=${cur.date_from}&date_to=${cur.date_to}`;

  const lines: StatementLine[] = [
    {
      key: "gross_rev",
      label: "Omzet Pesanan Selesai (Bebas PPN & Ongkir)",
      formula: "SUM(subtotal_amount − discount_amount + service_charge_amount) untuk pesanan COMPLETED/REFUNDED.",
      basis: "completed_at (zona waktu tenant)",
      value: cur.gross_revenue_completed,
      prevValue: prev?.gross_revenue_completed,
      emphasis: "plus",
      href: "/orders",
      hrefLabel: "Pesanan",
    },
    {
      key: "refund",
      label: "Retur & Pengembalian Dana",
      formula: "SUM(order_payments.amount) untuk payment_kind = 'REFUND'.",
      basis: "paid_at (tanggal dana dikembalikan)",
      value: cur.refund_contra_revenue,
      prevValue: prev?.refund_contra_revenue,
      emphasis: "minus",
      href: "/orders?tab=all",
      hrefLabel: "Lihat Refund",
    },
    {
      key: "net_rev",
      label: "Omzet Bersih",
      formula: "Omzet Pesanan Selesai − Retur & Pengembalian Dana.",
      basis: "Basis laporan aktif",
      value: cur.net_revenue,
      prevValue: prev?.net_revenue,
      emphasis: "subtotal",
    },
    {
      key: "cogs",
      label: "Biaya Bahan Baku & Kemasan Aktual (Direct COGS)",
      formula: "SUM(orders.total_direct_cogs_snapshot) dari alokasi lot stok FEFO aktual, bukan estimasi HPP.",
      basis: "completed_at pesanan",
      value: cur.direct_cogs_actual,
      prevValue: prev?.direct_cogs_actual,
      emphasis: "minus",
      href: "/production",
      hrefLabel: "Produksi",
    },
    {
      key: "gross_profit",
      label: "Laba Kotor",
      formula: "Omzet Bersih − Direct COGS Aktual.",
      basis: "Subtotal utama",
      value: cur.gross_profit,
      prevValue: prev?.gross_profit,
      emphasis: "subtotal",
    },
    {
      key: "opex",
      label: "Beban Operasional Bisnis",
      formula: "Net kas keluar BISNIS (entry_kind = OPERATIONAL_EXPENSE, dikurangi reversal).",
      basis: "occurred_at Buku Kas",
      value: cur.business_operational_expense,
      prevValue: prev?.business_operational_expense,
      emphasis: "minus",
      href: `/finance/ledger?${qs}`,
      hrefLabel: "Buku Kas",
    },
    {
      key: "payroll",
      label: "Beban Gaji & Payroll",
      formula: "Net kas keluar BISNIS (entry_kind = PAYROLL_EXPENSE); kasbon karyawan terpisah sebagai piutang.",
      basis: "occurred_at Buku Kas",
      value: cur.payroll_expense,
      prevValue: prev?.payroll_expense,
      emphasis: "minus",
      href: "/hr/payroll",
      hrefLabel: "Payroll",
    },
    {
      key: "waste",
      label: "Beban Bahan Rusak & Gagal Produksi (P&L)",
      formula: "production_batches.waste_spoilage_expense + lot_write_offs dengan waste_reasons.affects_pnl_expense = TRUE.",
      basis: "completed_at batch / created_at write-off",
      value: cur.waste_spoilage_expense,
      prevValue: prev?.waste_spoilage_expense,
      emphasis: "minus",
      href: "/production",
      hrefLabel: "Waste",
    },
    {
      key: "depr",
      label: "Penyusutan Aset CapEx",
      formula: "SUM(asset_depreciation_runs.amount) untuk bulan yang bersinggungan dengan rentang laporan.",
      basis: "period_year / period_month (terpisah dari CAPEX_OUT)",
      value: cur.depreciation_expense,
      prevValue: prev?.depreciation_expense,
      emphasis: "minus",
      href: "/finance/capex",
      hrefLabel: "CapEx",
    },
    {
      key: "gw_fee",
      label: "Biaya MDR & PPN Payment Gateway",
      formula: "Net SUM(total_mdr_fee + total_ppn_fee) dari gateway_settlements termasuk reversal.",
      basis: "payout_date pencairan bank",
      value: cur.gateway_fee_expense,
      prevValue: prev?.gateway_fee_expense,
      emphasis: "minus",
      href: "/finance/reconciliation",
      hrefLabel: "Rekonsiliasi",
    },
    {
      key: "total_opex",
      label: "Total Beban Usaha",
      formula: "OpEx + Gaji + Waste P&L + Penyusutan CapEx + Biaya MDR/PPN Gateway.",
      basis: "Subtotal beban",
      value: cur.total_operating_expenses,
      prevValue: prev?.total_operating_expenses,
      emphasis: "subtotal",
    },
    {
      key: "dp_forfeit",
      label: "Pendapatan Lain-Lain (DP Hangus)",
      formula: "SUM(order_payments.amount) untuk payment_kind = 'DP_FORFEIT'.",
      basis: "paid_at pembatalan hangus",
      value: cur.dp_forfeit_other_income,
      prevValue: prev?.dp_forfeit_other_income,
      emphasis: "plus",
      href: "/orders?tab=all",
      hrefLabel: "PO Hangus",
    },
    {
      key: "net_profit",
      label: "Laba Bersih Usaha",
      formula: "Laba Kotor − Total Beban Usaha + Pendapatan DP Hangus.",
      basis: "Bottom-line (bebas kas pribadi)",
      value: cur.net_business_profit,
      prevValue: prev?.net_business_profit,
      emphasis: "total",
    },
  ];

  const nonPnlItems = [
    {
      label: "PPN / Pajak Terkumpul (Pass-Through)",
      value: cur.tax_collected_excluded,
      note: "Liabilitas pajak; dikecualikan dari omzet.",
      tone: "text-[var(--text-muted)]",
    },
    {
      label: "Ongkir Kurir Terkumpul (Pass-Through)",
      value: cur.delivery_fee_collected_excluded,
      note: "Titipan ongkos kirim; bukan margin usaha.",
      tone: "text-[var(--text-muted)]",
    },
    {
      label: "Write-Off Non-P&L (Sampel / Koreksi)",
      value: cur.waste_excluded_non_pnl,
      note: "Alasan waste dengan affects_pnl_expense = FALSE.",
      tone: "text-[var(--text-muted)]",
    },
    {
      label: "Saldo Titipan DP PO (Posisi Saat Ini)",
      value: cur.po_deposit_liability_balance,
      note: "Liabilitas PO aktif hari ini; belum diakui omzet.",
      tone: "text-[var(--info-fg)]",
    },
    {
      label: "Kas Pribadi Pemilik (Terisolasi ADR-016)",
      value: cur.personal_cash_out,
      note: "Tidak pernah mengurangi laba bersih usaha.",
      tone: "text-[var(--warning-fg)]",
    },
  ];

  return (
    <div className="space-y-4">
      <SurfaceCard className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-elevated)]/40 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">Rincian Laporan Laba Rugi (Dual-Costing)</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Klik ikon tanda tanya untuk rumus eksak atau tautan kanan untuk menelusuri dokumen sumber.
            </p>
          </div>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
            {cur.date_from} s.d. {cur.date_to}
          </span>
        </div>

        <div className="overflow-x-auto">
          {/* allow-native-table: hierarchical accounting statement with fixed order and subtotals */}
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-elevated)]/25 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-2.5">Komponen</th>
                <th className="px-4 py-2.5 text-right">Nominal (Rp)</th>
                <th className="px-4 py-2.5 text-right">% Omzet</th>
                {prev ? (
                  <>
                    <th className="px-4 py-2.5 text-right">Periode Lalu</th>
                    <th className="px-4 py-2.5 text-right">Δ%</th>
                  </>
                ) : null}
                <th className="px-5 py-2.5 text-right">Telusur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {lines.map((ln) => {
                const isMinus = ln.emphasis === "minus";
                const isPlus = ln.emphasis === "plus";
                const isSubtotal = ln.emphasis === "subtotal";
                const isTotal = ln.emphasis === "total";
                const rowBg = isTotal
                  ? "bg-[color-mix(in_srgb,var(--primary)_10%,var(--surface))]"
                  : isSubtotal
                    ? "bg-[var(--surface-elevated)]/55"
                    : "hover:bg-[var(--surface-elevated)]/30";
                const valClass = isMinus
                  ? "text-[var(--danger-fg)]"
                  : isPlus
                    ? "text-[var(--success-fg)]"
                    : isTotal
                      ? "text-sm font-bold text-[var(--text)]"
                      : "text-[var(--text)]";
                const ratio = computeRatioPct(ln.value, cur.net_revenue);
                return (
                  <tr key={ln.key} className={`transition-colors ${rowBg}`}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className={isSubtotal || isTotal ? "font-bold text-[var(--text)]" : "font-medium text-[var(--text)]"}>
                          {ln.label}
                        </span>
                        <InfoTooltip title={ln.label} content={`${ln.formula} Basis waktu: ${ln.basis}.`} />
                      </div>
                    </td>
                    <td className={`whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums ${valClass} ${isSubtotal || isTotal ? "font-bold" : ""}`}>
                      {isMinus ? `- ${formatIdr(ln.value)}` : isPlus ? `+ ${formatIdr(ln.value)}` : formatIdr(ln.value)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                      {formatPct(ratio)}
                    </td>
                    {prev ? (
                      <>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {formatIdr(ln.prevValue ?? "0")}
                        </td>
                        <td className={`whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums ${deltaBadgeClass(ln.value, ln.prevValue, isMinus || ln.key === "total_opex")}`}>
                          {rowDeltaText(ln.value, ln.prevValue)}
                        </td>
                      </>
                    ) : null}
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {ln.href ? (
                        <Link href={ln.href} className="font-semibold text-[var(--primary)] hover:underline">
                          {ln.hrefLabel} →
                        </Link>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      <SurfaceCard className="p-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Pos Informasi di Luar Laba Rugi (Non-P&amp;L &amp; Terisolasi)
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {nonPnlItems.map((it) => (
            <div key={it.label} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
              <p className={`text-[11px] font-semibold ${it.tone}`}>{it.label}</p>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                {formatIdr(it.value)}
              </p>
              <p className="mt-1 text-[10px] leading-snug text-[var(--text-muted)]">{it.note}</p>
            </div>
          ))}
        </div>
      </SurfaceCard>
    </div>
  );
}
