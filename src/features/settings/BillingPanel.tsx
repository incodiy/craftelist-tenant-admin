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

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{sub.plan_name} ({sub.plan_code})</h2>
          <StatusBadge label={sub.status} tone={sub.status === "ACTIVE" ? "success" : "warning"} />
        </div>
        <p className="text-sm text-[var(--text-muted)]">
          Mode Tagihan: {sub.billing_mode} · Outlet: {sub.active_outlets}/{sub.max_outlets === 0 ? "∞" : sub.max_outlets} · Staf:{" "}
          {sub.active_users}/{sub.max_users === 0 ? "∞" : sub.max_users}
        </p>
        <div className="flex gap-2">
          <ActionButton disabled={checkoutMutation.isPending} onClick={() => checkoutMutation.mutate("MONTHLY")}>
            Perpanjang Bulanan
          </ActionButton>
          <ActionButton disabled={checkoutMutation.isPending} onClick={() => checkoutMutation.mutate("ANNUAL")}>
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
