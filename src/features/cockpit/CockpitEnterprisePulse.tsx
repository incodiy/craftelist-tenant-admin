"use client";

import {
  Activity,
  Building2,
  InfoTooltip,
  Layers,
  Lock,
  Sparkles,
  StatusBadge,
  SurfaceCard,
  Users,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import type { CashflowForecast30d, EnterprisePulse } from "@/lib/cockpit-api";
import { formatRpCompact, formatRpExact, toNum } from "./cockpit-utils";

export interface CockpitEnterprisePulseProps {
  pulse?: EnterprisePulse;
  forecast?: CashflowForecast30d;
}

export function CockpitEnterprisePulse({ pulse, forecast }: CockpitEnterprisePulseProps) {
  if (!pulse && !forecast) return null;

  const netForecast = toNum(forecast?.projected_net_30d);
  const covPct = Math.min(Math.max(toNum(pulse?.fixed_cost_bep.bep_coverage_pct), 0), 100);
  const rawCovPct = toNum(pulse?.fixed_cost_bep.bep_coverage_pct);

  return (
    <div className="space-y-3">
      {pulse?.finance_gl_summary.available &&
      pulse.finance_gl_summary.gl_cutover_status === "PENDING_CUTOVER" ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/45 px-4 py-2.5 text-xs text-[var(--warning-fg)]">
          <span>
            <strong>Finance GL:</strong> Menunggu Opening Balance Cutover sebelum jurnal double-entry aktif penuh.
          </span>
          <Link href="/finance/gl" className="font-bold hover:underline">
            Buka Wizard Cutover →
          </Link>
        </div>
      ) : null}

      {pulse ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {/* 1. Product Studio R&D */}
          <SurfaceCard className="flex flex-col justify-between gap-2.5 p-4 transition hover:border-[var(--primary)]/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[var(--primary)]" />
                <h3 className="text-xs font-bold text-[var(--text)]">Product Studio (R&amp;D)</h3>
              </div>
              <Link href="/catalog/plans" className="text-[11px] font-semibold text-[var(--primary)] hover:underline">
                Buka →
              </Link>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-xl font-bold tabular-nums text-[var(--text)]">
                {pulse.product_studio.draft_plans_count} draft
              </span>
              <StatusBadge
                label={
                  pulse.product_studio.margin_eroded_count > 0
                    ? `${pulse.product_studio.margin_eroded_count} margin tergerus`
                    : "Margin aman"
                }
                tone={pulse.product_studio.margin_eroded_count > 0 ? "danger" : "success"}
              />
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2 text-[10px] text-[var(--text-muted)]">
              <span>Siap rilis: <strong className="font-mono text-[var(--text)]">{pulse.product_studio.ready_for_launch_count}</strong></span>
              <Link href="/catalog/plans/create" className="font-semibold text-[var(--primary)] hover:underline">
                + Rencana Baru
              </Link>
            </div>
          </SurfaceCard>

          {/* 2. Fixed Cost Burn & BEP Operasional */}
          <SurfaceCard className="flex flex-col justify-between gap-2.5 p-4 transition hover:border-[var(--primary)]/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-[var(--primary)]" />
                <h3 className="text-xs font-bold text-[var(--text)]">Burn Rate &amp; BEP Bulan Ini</h3>
                <InfoTooltip
                  title="Cakupan BEP Operasional"
                  content="Laba Kotor bulan berjalan dibagi beban tetap bulanan ternormalisasi (MONTHLY, QUARTERLY÷3, YEARLY÷12) dari master Beban Rutin."
                />
              </div>
              <Link href="/finance/gl?tab=recurring" className="text-[11px] font-semibold text-[var(--primary)] hover:underline">
                Atur →
              </Link>
            </div>
            {pulse.fixed_cost_bep.recurring_available ? (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-lg font-bold tabular-nums text-[var(--text)]">
                    {formatRpCompact(pulse.fixed_cost_bep.monthly_fixed_burn)}
                    <span className="text-[10px] font-normal text-[var(--text-muted)]">/bln</span>
                  </span>
                  <span className={`font-mono text-xs font-bold tabular-nums ${rawCovPct >= 100 ? "text-[var(--success-fg)]" : "text-[var(--warning-fg)]"}`}>
                    {rawCovPct.toFixed(1).replace(".", ",")}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${rawCovPct >= 100 ? "bg-[var(--success)]" : "bg-[var(--warning)]"}`}
                    style={{ width: `${covPct}%` }}
                  />
                </div>
              </>
            ) : (
              <p className="flex items-start gap-1.5 text-[11px] text-[var(--text-muted)]">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {pulse.fixed_cost_bep.recurring_unavailable_reason}
              </p>
            )}
            <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2 text-[10px] text-[var(--text-muted)]">
              <span>CapEx Aktif ({pulse.fixed_cost_bep.capex_count}):</span>
              <Link href="/finance/capex" className="font-mono font-semibold text-[var(--text)] hover:text-[var(--primary)] hover:underline">
                {formatRpCompact(pulse.fixed_cost_bep.total_capex_active)}
              </Link>
            </div>
          </SurfaceCard>

          {/* 3. SDM & Kasbon */}
          <SurfaceCard className="flex flex-col justify-between gap-2.5 p-4 transition hover:border-[var(--primary)]/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[var(--primary)]" />
                <h3 className="text-xs font-bold text-[var(--text)]">SDM &amp; Kasbon</h3>
              </div>
              {pulse.hr_summary.available ? (
                <Link href="/hr/employees" className="text-[11px] font-semibold text-[var(--primary)] hover:underline">
                  Buka →
                </Link>
              ) : null}
            </div>
            {pulse.hr_summary.available ? (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xl font-bold tabular-nums text-[var(--text)]">
                    {pulse.hr_summary.active_employees_count} staf
                  </span>
                  <StatusBadge
                    label={`${pulse.hr_summary.pending_leaves_count} cuti pending`}
                    tone={pulse.hr_summary.pending_leaves_count > 0 ? "warning" : "neutral"}
                  />
                </div>
                <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2 text-[10px] text-[var(--text-muted)]">
                  <span>
                    Kasbon ({pulse.hr_summary.open_cash_advances_count}):{" "}
                    <strong className="font-mono text-[var(--text)]">{formatRpCompact(pulse.hr_summary.open_cash_advances_balance)}</strong>
                  </span>
                  <Link href="/hr/payroll" className="font-semibold text-[var(--primary)] hover:underline">
                    {pulse.hr_summary.latest_payroll_period
                      ? `${pulse.hr_summary.latest_payroll_period} (${pulse.hr_summary.latest_payroll_status})`
                      : "Payroll"}
                  </Link>
                </div>
              </>
            ) : (
              <p className="flex items-start gap-1.5 text-[11px] text-[var(--text-muted)]">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {pulse.hr_summary.unavailable_reason}
              </p>
            )}
          </SurfaceCard>

          {/* 4. Finance GL & Verifikasi Pembayaran */}
          <SurfaceCard className="flex flex-col justify-between gap-2.5 p-4 transition hover:border-[var(--primary)]/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-[var(--primary)]" />
                <h3 className="text-xs font-bold text-[var(--text)]">Finance GL &amp; Verifikasi</h3>
              </div>
              <Link href="/finance/gl" className="text-[11px] font-semibold text-[var(--primary)] hover:underline">
                GL →
              </Link>
            </div>
            {pulse.finance_gl_summary.available ? (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <StatusBadge
                    label={pulse.finance_gl_summary.gl_cutover_status === "ACTIVE" ? "GL Aktif" : "Menunggu Cutover"}
                    tone={pulse.finance_gl_summary.gl_cutover_status === "ACTIVE" ? "success" : "warning"}
                  />
                  <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                    {pulse.finance_gl_summary.draft_journals_count} draf jurnal
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2 text-[10px] text-[var(--text-muted)]">
                  <span className={pulse.finance_gl_summary.unbalanced_draft_journals_count > 0 ? "font-bold text-[var(--danger-fg)]" : ""}>
                    Tak seimbang: {pulse.finance_gl_summary.unbalanced_draft_journals_count}
                  </span>
                  <Link href="/orders?status=AWAITING_VERIFICATION" className="font-semibold text-[var(--primary)] hover:underline">
                    {pulse.finance_gl_summary.pending_manual_payments_count} verif. bayar
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className="flex items-start gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {pulse.finance_gl_summary.unavailable_reason}
                </p>
                <div className="border-t border-[var(--border)]/60 pt-2 text-[10px]">
                  <Link href="/orders?status=AWAITING_VERIFICATION" className="font-semibold text-[var(--primary)] hover:underline">
                    {pulse.finance_gl_summary.pending_manual_payments_count} pembayaran manual menunggu →
                  </Link>
                </div>
              </>
            )}
          </SurfaceCard>
        </div>
      ) : null}

      {forecast ? (
        <SurfaceCard className="flex flex-wrap items-center justify-between gap-3 bg-[var(--surface-elevated)]/45 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[var(--primary)]" />
            <span className="font-bold text-[var(--text)]">Proyeksi Arus Kas 30 Hari</span>
            <InfoTooltip
              title="Rumus Cash Runway 30 Hari"
              content="Piutang Pre-Order jatuh pickup ≤30 hari − Hutang Supplier jatuh tempo ≤30 hari − Beban Rutin bulanan (jika modul Finance FULL aktif)."
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono tabular-nums">
            <span className="text-[var(--text-muted)]">
              +PO Masuk: <strong className="text-[var(--success-fg)]">{formatRpExact(forecast.po_expected_in_30d)}</strong>
            </span>
            <span className="text-[var(--text-muted)]">
              −Hutang AP: <strong className="text-[var(--danger-fg)]">{formatRpExact(forecast.ap_due_30d)}</strong>
            </span>
            <span className="text-[var(--text-muted)]">
              −Beban Rutin: <strong className="text-[var(--warning-fg)]">{forecast.recurring_included ? formatRpExact(forecast.recurring_due_30d) : "Terkunci"}</strong>
            </span>
            <span className={`rounded-full px-2.5 py-0.5 font-bold ${netForecast >= 0 ? "bg-[var(--success-bg)] text-[var(--success-fg)]" : "bg-[var(--danger-bg)] text-[var(--danger-fg)]"}`}>
              Net: {formatRpExact(forecast.projected_net_30d)}
            </span>
          </div>
        </SurfaceCard>
      ) : null}
    </div>
  );
}
