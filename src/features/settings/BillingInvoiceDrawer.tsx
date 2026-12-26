"use client";

import { DetailDrawer, MoneyText, StatusBadge } from "@craftelist/ui/primitives";
import {
  formatBillingDateTime,
  getBillingCycleLabel,
  getInvoiceStatusMeta,
} from "./billing-config";

export interface BillingInvoiceItem {
  id: string;
  invoice_no: string;
  plan_id?: string | null;
  plan_code?: string | null;
  plan_name?: string | null;
  billing_cycle: string;
  amount: string;
  currency: string;
  status: string;
  provider?: string | null;
  provider_ref?: string | null;
  idempotency_key: string;
  paid_at?: string | null;
  created_at: string;
}

export function BillingInvoiceDrawer({
  invoice,
  onClose,
}: {
  invoice: BillingInvoiceItem | null;
  onClose: () => void;
}) {
  const meta = getInvoiceStatusMeta(invoice?.status);
  return (
    <DetailDrawer
      open={Boolean(invoice)}
      title={invoice ? invoice.invoice_no : "Detail Invoice"}
      subtitle="Rincian tagihan langganan SaaS (bersifat append-only)"
      onClose={onClose}
    >
      {invoice ? (
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 px-3.5 py-3">
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Total Tagihan</p>
              <div className="mt-0.5 text-lg font-bold text-[var(--text)]">
                <MoneyText value={invoice.amount} />
              </div>
            </div>
            <StatusBadge label={meta.label} tone={meta.tone} dot />
          </div>

          <dl className="divide-y divide-[var(--border)]/70 rounded-xl border border-[var(--border)]">
            <div className="flex justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-[var(--text-muted)]">Nomor Invoice</dt>
              <dd className="font-mono font-semibold text-[var(--text)]">{invoice.invoice_no}</dd>
            </div>
            <div className="flex justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-[var(--text-muted)]">Paket Tujuan</dt>
              <dd className="font-semibold text-[var(--text)]">
                {invoice.plan_name ?? invoice.plan_code ?? "-"}
              </dd>
            </div>
            <div className="flex justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-[var(--text-muted)]">Siklus Tagihan</dt>
              <dd className="text-[var(--text)]">{getBillingCycleLabel(invoice.billing_cycle)}</dd>
            </div>
            <div className="flex justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-[var(--text-muted)]">Tanggal Dibuat</dt>
              <dd className="font-mono tabular-nums text-[var(--text)]">
                {formatBillingDateTime(invoice.created_at)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-[var(--text-muted)]">Tanggal Lunas</dt>
              <dd className="font-mono tabular-nums text-[var(--text)]">
                {formatBillingDateTime(invoice.paid_at)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-[var(--text-muted)]">Provider / Ref</dt>
              <dd className="font-mono text-[var(--text)]">
                {invoice.provider ? `${invoice.provider} · ${invoice.provider_ref ?? "-"}` : "-"}
              </dd>
            </div>
            <div className="px-3.5 py-2.5">
              <dt className="text-[var(--text-muted)]">Idempotency Key</dt>
              <dd className="mt-1 break-all font-mono text-[11px] text-[var(--text)]">
                {invoice.idempotency_key}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
    </DetailDrawer>
  );
}
