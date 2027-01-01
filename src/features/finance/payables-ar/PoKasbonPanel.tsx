"use client";

import Link from "next/link";
import { EmptyState, formatIdr, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { PayablesArOverviewDto } from "@/lib/payables-ar-api";

const ORDER_STATUS_LABEL: Record<string, { label: string; tone: "warning" | "info" | "success" | "neutral" }> = {
  AWAITING_VERIFICATION: { label: "Menunggu Verifikasi", tone: "warning" },
  CONFIRMED: { label: "Terkonfirmasi", tone: "info" },
  IN_PRODUCTION: { label: "Produksi", tone: "info" },
  READY: { label: "Siap Ambil", tone: "success" },
};

export function PoKasbonPanel({ overview }: { overview: PayablesArOverviewDto }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text)]">
              Sisa Piutang Pre-Order ({overview.po_receivables_count})
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Total belum lunas:{" "}
              <span className="font-mono font-bold text-[var(--text)] tabular-nums">
                {formatIdr(overview.po_receivables_total)}
              </span>
            </p>
          </div>
          <Link
            href="/orders"
            className="inline-flex min-h-8 items-center rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold text-[var(--primary)] transition hover:border-[var(--primary)]/50"
          >
            Kelola di Pesanan →
          </Link>
        </div>

        {overview.po_receivables.length === 0 ? (
          <EmptyState
            title="Semua Pre-Order Lunas"
            description="Tidak ada sisa tagihan Pre-Order aktif pada cabang terpilih."
          />
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {overview.po_receivables.map((po) => {
              const st = ORDER_STATUS_LABEL[po.status] ?? { label: po.status, tone: "neutral" as const };
              return (
                <div key={po.order_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-[var(--primary)]">{po.order_no}</span>
                      <StatusBadge label={st.label} tone={st.tone} />
                    </div>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {po.customer_name} · {po.outlet_name}
                      {po.pickup_date ? ` · Ambil ${po.pickup_date}` : ""}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="font-bold text-[var(--text)]">{formatIdr(po.balance_due)}</p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      DP {formatIdr(po.paid_amount)} / {formatIdr(po.total_amount)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text)]">
              Piutang Kasbon Karyawan ({overview.kasbon_count})
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              {overview.can_view_kasbon ? (
                <>
                  Sisa kasbon aktif:{" "}
                  <span className="font-mono font-bold text-[var(--text)] tabular-nums">
                    {formatIdr(overview.kasbon_total)}
                  </span>
                </>
              ) : (
                "Hanya dapat dilihat oleh Owner atau Finance Admin."
              )}
            </p>
          </div>
          {overview.can_view_kasbon ? (
            <Link
              href="/hr/payroll"
              className="inline-flex min-h-8 items-center rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold text-[var(--primary)] transition hover:border-[var(--primary)]/50"
            >
              Kelola di Payroll →
            </Link>
          ) : null}
        </div>

        {!overview.can_view_kasbon ? (
          <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-4 text-xs text-[var(--text-muted)]">
            Data kasbon karyawan dilindungi kebijakan privasi SDM.
          </p>
        ) : overview.kasbon_items.length === 0 ? (
          <EmptyState
            title="Tidak Ada Kasbon Aktif"
            description="Seluruh kasbon karyawan telah lunas atau belum dicairkan."
          />
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {overview.kasbon_items.map((k) => (
              <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-[var(--text)]">{k.employee_name}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {k.outlet_name ?? "Tingkat Pusat"}
                    {k.disbursed_at ? ` · Cair ${k.disbursed_at}` : ""}
                    {" · "}Cicilan {formatIdr(k.installment_amount)}/bln
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-bold text-[var(--text)]">{formatIdr(k.remaining_balance)}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">dari {formatIdr(k.amount)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
