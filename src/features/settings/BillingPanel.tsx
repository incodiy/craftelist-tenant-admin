"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";

interface SubscriptionDetail {
  subscription_id: string;
  plan_code: string;
  plan_name: string;
  billing_mode: string;
  status: string;
  max_outlets: number;
  max_users: number;
  active_outlets: number;
  active_users: number;
}

interface CheckoutDto {
  invoice_id: string;
  amount: string;
  currency: string;
  status: string;
}

export function BillingPanel() {
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [invoice, setInvoice] = useState<CheckoutDto | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const subQuery = useQuery({
    queryKey: ["tenant", "billing", activeTenantId],
    queryFn: () => tenantRequest<SubscriptionDetail>("/billing/subscription", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const checkoutMutation = useMutation({
    mutationFn: (cycle: "MONTHLY" | "ANNUAL") =>
      tenantRequest<CheckoutDto>(
        "/billing/checkout",
        {
          method: "POST",
          body: JSON.stringify({
            plan_id: subQuery.data?.data.subscription_id,
            billing_cycle: cycle,
            idempotency_key: `chk-${Date.now()}-${cycle}`,
          }),
        },
        auth,
      ),
    onSuccess: (res) => {
      setInvoice(res.data);
      setMsg("Invoice langganan berhasil dibuat.");
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Checkout gagal."),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk melihat status langganan SaaS." />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold underline">Buka Halaman Login</Link>
      </SurfaceCard>
    );
  }
  if (subQuery.isLoading) return <SkeletonBlock className="h-28 w-full" />;
  if (subQuery.isError) return <ErrorState message={subQuery.error.message} onRetry={() => void subQuery.refetch()} />;

  const sub = subQuery.data?.data;
  if (!sub) return <EmptyState title="Belum ada langganan" description="Hubungi administrator platform." />;

  const BILLING_MODE_LABELS: Record<string, string> = {
    INTERNAL_COMPED: "Gratis Internal",
    MANUAL_TRANSFER: "Transfer Manual",
    AUTO_GATEWAY: "Otomatis Gateway",
    PAID: "Berbayar",
  };
  const SUB_STATUS_META: Record<string, { label: string; tone: "success" | "warning" | "danger" }> = {
    ACTIVE: { label: "Aktif", tone: "success" },
    TRIAL: { label: "Uji Coba", tone: "warning" },
    PAST_DUE: { label: "Menunggu Bayar", tone: "danger" },
    CANCELLED: { label: "Berakhir", tone: "danger" },
  };
  const sMeta = SUB_STATUS_META[sub.status] ?? { label: sub.status, tone: "warning" as const };

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[var(--text)]">{sub.plan_name}</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Mode Tagihan: <span className="font-semibold text-[var(--text)]">{BILLING_MODE_LABELS[sub.billing_mode] ?? sub.billing_mode}</span> · Outlet:{" "}
              <span className="font-mono font-semibold text-[var(--text)]">{sub.active_outlets}/{sub.max_outlets === 0 ? "∞" : sub.max_outlets}</span> · Staf:{" "}
              <span className="font-mono font-semibold text-[var(--text)]">{sub.active_users}/{sub.max_users === 0 ? "∞" : sub.max_users}</span>
            </p>
          </div>
          <StatusBadge label={sMeta.label} tone={sMeta.tone} dot />
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionButton disabled={checkoutMutation.isPending} onClick={() => checkoutMutation.mutate("MONTHLY")}>
            Perpanjang Bulanan
          </ActionButton>
          <ActionButton variant="secondary" disabled={checkoutMutation.isPending} onClick={() => checkoutMutation.mutate("ANNUAL")}>
            Perpanjang Tahunan
          </ActionButton>
        </div>
      </SurfaceCard>
      {msg ? <p className="text-xs text-[var(--text-muted)]">{msg}</p> : null}
      {invoice ? (
        <SurfaceCard className="space-y-1 text-sm">
          <p className="font-mono text-xs">Invoice: {invoice.invoice_id}</p>
          <p>Status: {invoice.status}</p>
          <MoneyText value={invoice.amount} />
        </SurfaceCard>
      ) : null}
    </div>
  );
}
