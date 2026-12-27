"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import {
  AlertTriangle,
  ConfirmDialog,
  ContextualGuideBanner,
  CreditCard,
  EmptyState,
  ErrorState,
  Eye,
  FileText,
  MoneyText,
  ShieldAlert,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";
import { BillingInvoiceDrawer, type BillingInvoiceItem } from "./BillingInvoiceDrawer";
import { BillingPlansGrid, type BillingPlan } from "./BillingPlansGrid";
import {
  SettingsFeedbackBanner,
  SettingsSubNav,
  type SettingsFeedbackState,
} from "./SettingsSubNav";
import {
  canCheckoutBilling,
  canViewBilling,
  formatBillingDate,
  formatQuotaLabel,
  getBillingCycleLabel,
  getBillingModeLabel,
  getInvoiceStatusMeta,
  getSubscriptionStatusMeta,
  isGraceOrExpired,
} from "./billing-config";

interface SubscriptionDetail {
  subscription_id: string;
  plan_id: string;
  plan_code: string;
  plan_name: string;
  billing_mode: string;
  billing_cycle: string;
  status: string;
  max_outlets: number;
  max_users: number;
  max_monthly_transactions: number;
  monthly_price: string;
  annual_price: string;
  white_label_enabled: boolean;
  active_outlets: number;
  active_users: number;
  current_period_start: string;
  current_period_end?: string | null;
  grace_until?: string | null;
  override_reason?: string | null;
}

interface CheckoutResponse {
  invoice_id: string;
  invoice_no: string;
  plan_id: string;
  plan_code: string;
  plan_name: string;
  billing_cycle: string;
  amount: string;
  currency: string;
  status: string;
  idempotency_key: string;
}

interface PendingCheckout {
  plan: BillingPlan;
  cycle: "MONTHLY" | "ANNUAL";
  idempotencyKey: string;
}

type InvoiceRow = BillingInvoiceItem & Record<string, unknown>;

export function BillingPanel() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const canView = canViewBilling(activeRole);
  const canCheckout = canCheckoutBilling(activeRole);

  const [subTab, setSubTab] = useState<"plans" | "invoices">("plans");
  const [cycle, setCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [pending, setPending] = useState<PendingCheckout | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<BillingInvoiceItem | null>(null);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const subQuery = useQuery({
    queryKey: ["tenant", "billing", activeTenantId],
    queryFn: () => tenantRequest<SubscriptionDetail>("/billing/subscription", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId && canView),
  });
  const plansQuery = useQuery({
    queryKey: ["tenant", "billing-plans", activeTenantId],
    queryFn: () => tenantRequest<BillingPlan[]>("/billing/plans", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId && canView),
  });
  const invoicesQuery = useQuery({
    queryKey: ["tenant", "billing-invoices", activeTenantId],
    queryFn: () =>
      tenantRequest<BillingInvoiceItem[]>("/billing/invoices?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId && canView),
  });

  const checkoutMutation = useMutation({
    mutationFn: (req: PendingCheckout) =>
      tenantRequest<CheckoutResponse>(
        "/billing/checkout",
        {
          method: "POST",
          body: JSON.stringify({
            plan_id: req.plan.id,
            billing_cycle: req.cycle,
            idempotency_key: req.idempotencyKey,
          }),
        },
        auth,
      ),
    onSuccess: (res) => {
      setPending(null);
      setSubTab("invoices");
      setFeedback({
        kind: "success",
        text: `Invoice ${res.data.invoice_no} untuk paket ${res.data.plan_name} (${getBillingCycleLabel(res.data.billing_cycle)}) berhasil dibuat.`,
      });
      void qc.invalidateQueries({ queryKey: ["tenant", "billing-invoices"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "billing"] });
    },
    onError: (err) => {
      setPending(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membuat invoice langganan.",
      });
    },
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk melihat status langganan SaaS."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  if (!canView) {
    return (
      <section className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-[var(--text)]">Langganan &amp; Tagihan SaaS</h1>
              <TenantScopeBadge />
            </div>
            <p className="text-sm text-[var(--text-muted)]">
              Informasi paket dan riwayat invoice dibatasi untuk Pemilik Usaha dan Admin Outlet.
            </p>
          </div>
          <StatusBadge label="Akses Dibatasi" tone="warning" dot />
        </header>
        <SettingsSubNav />
        <SurfaceCard className="space-y-2 p-6">
          <div className="flex items-center gap-2 text-[var(--warning-fg)]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-bold">Akses Dibatasi</h2>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Hubungi Pemilik Usaha untuk meninjau kuota paket atau status perpanjangan langganan.
          </p>
        </SurfaceCard>
      </section>
    );
  }

  const sub = subQuery.data?.data;
  const plans = plansQuery.data?.data ?? [];
  const invoices = invoicesQuery.data?.data ?? [];
  const subMeta = getSubscriptionStatusMeta(sub?.status);
  const outletPct = sub && sub.max_outlets > 0 ? Math.min(100, Math.round((sub.active_outlets / sub.max_outlets) * 100)) : 0;
  const userPct = sub && sub.max_users > 0 ? Math.min(100, Math.round((sub.active_users / sub.max_users) * 100)) : 0;

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--text)]">Langganan &amp; Tagihan SaaS</h1>
            <TenantScopeBadge />
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Pantau kuota outlet/staf aktif, pilih paket perpanjangan atau upgrade, dan tinjau riwayat invoice.
          </p>
        </div>
        {sub ? <StatusBadge label={subMeta.label} tone={subMeta.tone} dot /> : null}
      </header>

      <SettingsSubNav />

      <div className="inline-flex flex-wrap rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1">
        {([
          { id: "plans", label: "Paket & Kuota", Icon: CreditCard },
          { id: "invoices", label: `Riwayat Invoice (${invoices.length})`, Icon: FileText },
        ] as Array<{ id: "plans" | "invoices"; label: string; Icon: typeof CreditCard }>).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
              subTab === id
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {sub && isGraceOrExpired(sub.status) ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 px-4 py-3 text-xs text-[var(--danger-fg)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  {sub.status === "GRACE_PERIOD"
                    ? `Masa Tenggang Langganan hingga ${formatBillingDate(sub.grace_until)}`
                    : "Langganan Tidak Aktif — Mode Baca & Ekspor"}
                </p>
                <p>
                  Data historis, laporan, dan ekspor tetap dapat diakses. Segera perpanjang paket agar pembuatan outlet, staf, dan transaksi baru kembali terbuka.
                </p>
              </div>
            </div>
          ) : null}

          {sub && sub.billing_mode === "INTERNAL_COMPED" ? (
            <div className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary)]/10 px-4 py-3 text-xs text-[var(--text)]">
              <p className="font-semibold">Paket Gratis Internal</p>
              <p className="text-[var(--text-muted)]">
                Akun ini dikelola secara internal tanpa kewajiban perpanjangan otomatis.{" "}
                {sub.override_reason ? `Catatan: ${sub.override_reason}` : ""}
              </p>
            </div>
          ) : null}

          {subQuery.isError ? (
            <ErrorState message={subQuery.error.message} onRetry={() => void subQuery.refetch()} />
          ) : null}

          {subTab === "plans" ? (
            <SurfaceCard className="space-y-5">
              <BillingPlansGrid
                plans={plans}
                isLoading={plansQuery.isLoading}
                isError={plansQuery.isError}
                errorMessage={plansQuery.error?.message}
                onRetry={() => void plansQuery.refetch()}
                currentPlanId={sub?.plan_id}
                cycle={cycle}
                onCycleChange={setCycle}
                canCheckout={canCheckout}
                isPending={checkoutMutation.isPending}
                onSelectPlan={(plan, selectedCycle, idempotencyKey) =>
                  setPending({ plan, cycle: selectedCycle, idempotencyKey })
                }
              />
            </SurfaceCard>
          ) : (
            <SurfaceCard className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
                  Riwayat Invoice Langganan
                </h2>
                <StatusBadge label="Append-Only" tone="neutral" />
              </div>
              {invoicesQuery.isError ? (
                <ErrorState message={invoicesQuery.error.message} onRetry={() => void invoicesQuery.refetch()} />
              ) : null}
              <CraftTable<InvoiceRow>
                tableId="tenant-billing-invoices-table"
                tier="enterprise"
                language="id"
                data={invoices as InvoiceRow[]}
                isLoading={invoicesQuery.isLoading}
                searchPlaceholder="Cari nomor invoice atau paket..."
                emptyMessage="Belum ada riwayat invoice langganan."
                enableColumnToggle
                onRefresh={() => void invoicesQuery.refetch()}
                columns={[
                  {
                    key: "invoice_no",
                    label_id: "No. Invoice",
                    label_en: "Invoice No",
                    sortable: true,
                    render: (v) => <span className="font-mono text-xs text-[var(--text)]">{String(v)}</span>,
                  },
                  {
                    key: "plan_name",
                    label_id: "Paket & Siklus",
                    label_en: "Plan & Cycle",
                    render: (_, row) => (
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-[var(--text)]">{row.plan_name ?? row.plan_code ?? "-"}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{getBillingCycleLabel(row.billing_cycle)}</p>
                      </div>
                    ),
                  },
                  {
                    key: "amount",
                    label_id: "Nominal",
                    label_en: "Amount",
                    sortable: true,
                    render: (v) => <MoneyText value={String(v)} />,
                  },
                  {
                    key: "status",
                    label_id: "Status",
                    label_en: "Status",
                    sortable: true,
                    filterType: "select",
                    render: (v) => {
                      const meta = getInvoiceStatusMeta(String(v));
                      return <StatusBadge label={meta.label} tone={meta.tone} dot />;
                    },
                  },
                  {
                    key: "created_at",
                    label_id: "Dibuat",
                    label_en: "Created",
                    sortable: true,
                    render: (v) => (
                      <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                        {formatBillingDate(String(v))}
                      </span>
                    ),
                  },
                ]}
                actions={(row) => (
                  <button
                    type="button"
                    onClick={() => setSelectedInvoice(row)}
                    aria-label={`Detail ${row.invoice_no}`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] transition hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              />
            </SurfaceCard>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <SurfaceCard className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                Status &amp; Kuota Paket
              </h2>
              {sub?.white_label_enabled ? <StatusBadge label="White-Label" tone="info" /> : null}
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Paket Aktif</dt>
                <dd className="font-bold text-[var(--text)]">{sub?.plan_name ?? "-"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Mode &amp; Siklus</dt>
                <dd className="font-semibold text-[var(--text)]">
                  {sub ? `${getBillingModeLabel(sub.billing_mode)} · ${getBillingCycleLabel(sub.billing_cycle)}` : "-"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Periode Aktif</dt>
                <dd className="text-right font-mono text-[11px] tabular-nums text-[var(--text)]">
                  {sub ? `${formatBillingDate(sub.current_period_start)} – ${formatBillingDate(sub.current_period_end)}` : "-"}
                </dd>
              </div>

              <div className="space-y-1 border-t border-[var(--border)]/70 pt-2.5">
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-muted)]">Kuota Outlet</dt>
                  <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                    {sub ? formatQuotaLabel(sub.active_outlets, sub.max_outlets) : "-"}
                  </dd>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                  <div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${outletPct}%` }} />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-muted)]">Kuota Staf Aktif</dt>
                  <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                    {sub ? formatQuotaLabel(sub.active_users, sub.max_users) : "-"}
                  </dd>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${userPct}%` }} />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Batas Tx / Bulan</dt>
                <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                  {sub ? (sub.max_monthly_transactions === 0 ? "Unlimited" : sub.max_monthly_transactions.toLocaleString("id-ID")) : "-"}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--border)]/70 pt-2">
                <dt className="text-[var(--text-muted)]">Payment Gateway</dt>
                <dd>
                  <Link href="/settings/payment-gateway" className="font-semibold text-[var(--primary)] hover:underline">
                    Atur Gateway →
                  </Link>
                </dd>
              </div>
            </dl>
          </SurfaceCard>

          <ContextualGuideBanner
            storageKey="tenant-billing-saas"
            compact
            title="Panduan Perpanjangan & Masa Tenggang"
            summary="Nominal tagihan dihitung 100% di server dari katalog paket resmi. Invoice bersifat append-only dan otomatis mengaktifkan paket begitu webhook pembayaran lunas diterima."
            items={[
              {
                term: "Masa Tenggang (SP-04)",
                description: "Setelah periode habis, tenant masuk grace period 7 hari sebelum mutasi baru dikunci; baca & ekspor tetap aktif.",
              },
              {
                term: "Idempotency Checkout",
                description: "Klik ulang pada dialog yang sama tidak membuat tagihan ganda.",
              },
            ]}
          />
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        title="Buat Invoice Langganan?"
        description={
          pending
            ? `Invoice baru untuk paket ${pending.plan.name} (${getBillingCycleLabel(pending.cycle)}) akan dibuat sesuai harga resmi server. Anda dapat melanjutkannya ke pembayaran.`
            : ""
        }
        confirmLabel={checkoutMutation.isPending ? "Membuat Invoice..." : "Buat Invoice"}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) checkoutMutation.mutate(pending);
        }}
      />

      <BillingInvoiceDrawer invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </section>
  );
}
