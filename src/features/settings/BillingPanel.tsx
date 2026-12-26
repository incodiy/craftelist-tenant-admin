"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  AlertTriangle,
  ConfirmDialog,
  ContextualGuideBanner,
  EmptyState,
  ErrorState,
  Eye,
  MoneyText,
  ShieldAlert,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";
import { BillingInvoiceDrawer, type BillingInvoiceItem } from "./BillingInvoiceDrawer";
import { BillingPlansGrid, type BillingPlan } from "./BillingPlansGrid";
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
type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function BillingPanel() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const canView = canViewBilling(activeRole);
  const canCheckout = canCheckoutBilling(activeRole);

  const [cycle, setCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [pending, setPending] = useState<PendingCheckout | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<BillingInvoiceItem | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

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
      <section className="space-y-4">
        <header>
          <h1 className="text-2xl font-bold">Langganan &amp; Tagihan SaaS</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Informasi paket dan riwayat invoice dibatasi untuk Pemilik Usaha dan Admin Outlet.
          </p>
        </header>
        <SurfaceCard className="space-y-2 p-6">
          <div className="flex items-center gap-2 text-[var(--warning-fg)]">
            <ShieldAlert className="h-5 w-5" />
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

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Langganan &amp; Tagihan SaaS</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Pantau kuota outlet/staf aktif, pilih paket perpanjangan atau upgrade, dan tinjau riwayat invoice.
          </p>
        </div>
        {sub ? <StatusBadge label={subMeta.label} tone={subMeta.tone} dot /> : null}
      </header>

      {sub && isGraceOrExpired(sub.status) ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 px-4 py-3 text-xs text-[var(--danger-fg)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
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

      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)]/40 text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {subQuery.isError ? (
        <ErrorState message={subQuery.error.message} onRetry={() => void subQuery.refetch()} />
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Kuota Outlet"
          value={sub ? formatQuotaLabel(sub.active_outlets, sub.max_outlets) : "-"}
          tone="info"
          loading={subQuery.isLoading}
          progress={sub && sub.max_outlets > 0 ? Math.min(100, (sub.active_outlets / sub.max_outlets) * 100) : 0}
        />
        <StatCard
          label="Kuota Staf Aktif"
          value={sub ? formatQuotaLabel(sub.active_users, sub.max_users) : "-"}
          tone="success"
          loading={subQuery.isLoading}
          progress={sub && sub.max_users > 0 ? Math.min(100, (sub.active_users / sub.max_users) * 100) : 0}
        />
        <StatCard
          label="Batas Tx / Bulan"
          value={sub ? (sub.max_monthly_transactions === 0 ? "∞" : sub.max_monthly_transactions.toLocaleString("id-ID")) : "-"}
          tone="neutral"
          loading={subQuery.isLoading}
        />
      </div>

      {sub ? (
        <SurfaceCard className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[var(--text)]">{sub.plan_name}</h2>
              <StatusBadge label={getBillingModeLabel(sub.billing_mode)} tone="neutral" />
              {sub.white_label_enabled ? <StatusBadge label="White-Label" tone="info" /> : null}
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Siklus: <span className="font-semibold text-[var(--text)]">{getBillingCycleLabel(sub.billing_cycle)}</span> · Aktif:{" "}
              <span className="font-mono tabular-nums text-[var(--text)]">{formatBillingDate(sub.current_period_start)}</span> s.d.{" "}
              <span className="font-mono tabular-nums text-[var(--text)]">{formatBillingDate(sub.current_period_end)}</span>
            </p>
          </div>
          {!canCheckout ? (
            <p className="text-xs text-[var(--text-muted)]">
              Hanya Pemilik Usaha yang dapat membuat invoice perpanjangan atau upgrade paket.
            </p>
          ) : null}
        </SurfaceCard>
      ) : null}

      <ContextualGuideBanner
        storageKey="tenant-billing-saas"
        compact
        title="Panduan Perpanjangan & Masa Tenggang"
        summary="Nominal tagihan dihitung 100% di server dari katalog paket resmi. Invoice bersifat append-only dan otomatis mengaktifkan paket begitu webhook pembayaran lunas diterima."
        items={[
          { term: "Masa Tenggang (SP-04)", description: "Setelah periode habis, tenant masuk grace period 7 hari sebelum mutasi baru dikunci; baca & ekspor tetap aktif." },
          { term: "Idempotency Checkout", description: "Klik ulang pada dialog yang sama tidak membuat tagihan ganda." },
        ]}
      />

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

      <div className="space-y-3">
        <h2 className="text-base font-bold text-[var(--text)]">Riwayat Invoice Langganan</h2>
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] transition hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}
        />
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
