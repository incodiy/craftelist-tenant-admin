"use client";

import {
  ActionButton,
  Check,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { annualSavingsPct, generateCheckoutIdempotencyKey } from "./billing-config";

export interface BillingPlan {
  id: string;
  code: string;
  name: string;
  max_outlets: number;
  max_users: number;
  max_monthly_transactions: number;
  monthly_price: string;
  annual_price: string;
  white_label_enabled: boolean;
  is_active: boolean;
}

export function BillingPlansGrid({
  plans,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  currentPlanId,
  cycle,
  onCycleChange,
  canCheckout,
  isPending,
  onSelectPlan,
}: {
  plans: BillingPlan[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  currentPlanId?: string;
  cycle: "MONTHLY" | "ANNUAL";
  onCycleChange: (next: "MONTHLY" | "ANNUAL") => void;
  canCheckout: boolean;
  isPending: boolean;
  onSelectPlan: (plan: BillingPlan, cycle: "MONTHLY" | "ANNUAL", idempotencyKey: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Pilih Paket Langganan</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Data harga &amp; kuota dimuat langsung dari database paket komersial.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-1 text-xs">
          <button
            type="button"
            onClick={() => onCycleChange("MONTHLY")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition ${
              cycle === "MONTHLY" ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "text-[var(--text-muted)]"
            }`}
          >
            Bulanan
          </button>
          <button
            type="button"
            onClick={() => onCycleChange("ANNUAL")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition ${
              cycle === "ANNUAL" ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "text-[var(--text-muted)]"
            }`}
          >
            Tahunan
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <SkeletonBlock className="h-48 w-full rounded-2xl" />
          <SkeletonBlock className="h-48 w-full rounded-2xl" />
          <SkeletonBlock className="h-48 w-full rounded-2xl" />
          <SkeletonBlock className="h-48 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState message={errorMessage ?? "Gagal memuat daftar paket."} onRetry={onRetry} />
      ) : plans.length === 0 ? (
        <EmptyState title="Belum ada paket komersial" description="Hubungi administrator platform." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {plans.map((plan) => {
            const isCurrent = currentPlanId === plan.id;
            const savings = annualSavingsPct(plan.monthly_price, plan.annual_price);
            const price = cycle === "ANNUAL" ? plan.annual_price : plan.monthly_price;
            return (
              <SurfaceCard
                key={plan.id}
                className={`flex flex-col justify-between gap-4 ${
                  isCurrent ? "border-[var(--primary)] bg-[var(--primary)]/8 ring-1 ring-[var(--primary)]/40" : ""
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[var(--text)]">{plan.name}</h3>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">{plan.code}</p>
                    </div>
                    {isCurrent ? <StatusBadge label="Aktif" tone="success" dot /> : null}
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[var(--text)]">
                      <MoneyText value={price} />
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      per {cycle === "ANNUAL" ? "tahun (365 hari)" : "bulan (30 hari)"}
                      {cycle === "ANNUAL" && savings > 0 ? (
                        <span className="ml-1.5 font-semibold text-[var(--success-fg)]">Hemat {savings}%</span>
                      ) : null}
                    </p>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[var(--text)]">
                    <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[var(--success-fg)]" /> {plan.max_outlets === 0 ? "Unlimited" : plan.max_outlets} outlet</li>
                    <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[var(--success-fg)]" /> {plan.max_users === 0 ? "Unlimited" : plan.max_users} staf aktif</li>
                    <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[var(--success-fg)]" /> {plan.max_monthly_transactions === 0 ? "Unlimited" : plan.max_monthly_transactions.toLocaleString("id-ID")} tx/bulan</li>
                    {plan.white_label_enabled ? (
                      <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[var(--success-fg)]" /> White-label aktif</li>
                    ) : null}
                  </ul>
                </div>
                <ActionButton
                  variant={isCurrent ? "secondary" : "primary"}
                  disabled={!canCheckout || isPending}
                  onClick={() =>
                    onSelectPlan(plan, cycle, generateCheckoutIdempotencyKey(plan.code, cycle))
                  }
                  className="min-h-9 w-full"
                >
                  {!canCheckout ? "Khusus Pemilik" : isCurrent ? "Perpanjang Paket" : "Pilih Paket"}
                </ActionButton>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
