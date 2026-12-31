"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  ActionButton,
  DetailDrawer,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listPromotionRedemptions, type PromotionRecord } from "@/lib/promotions-api";
import {
  CHANNEL_SCOPE_LABELS,
  formatDateId,
  formatPromoBenefitSummary,
  PROMO_STATUS_META,
  PROMO_TYPE_LABELS,
} from "./promotions-utils";

export function PromoDetailDrawer({
  auth,
  tenantId,
  promo,
  canEdit,
  onClose,
}: {
  auth: TenantAuthOptions;
  tenantId: string | null;
  promo: PromotionRecord | null;
  canEdit: boolean;
  onClose: () => void;
}) {
  const redemptionsQuery = useQuery({
    queryKey: ["promotion-redemptions", tenantId, promo?.id],
    queryFn: () => listPromotionRedemptions(auth, promo!.id),
    enabled: Boolean(tenantId && auth.token && promo),
  });

  const statusMeta = promo ? PROMO_STATUS_META[promo.effective_status] : null;

  return (
    <DetailDrawer
      open={Boolean(promo)}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      title={promo ? `${promo.code}${promo.title ? ` — ${promo.title}` : ""}` : "Detail Promo"}
      subtitle={promo?.description ?? "Rincian aturan kampanye dan riwayat pesanan pengguna voucher."}
    >
      {promo ? (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Status</p>
              <div className="mt-1">{statusMeta ? <StatusBadge label={statusMeta.label} tone={statusMeta.tone} dot /> : null}</div>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Tipe &amp; Potongan</p>
              <p className="mt-1 font-mono font-bold text-[var(--text)]">
                {PROMO_TYPE_LABELS[promo.promo_type]} · {formatPromoBenefitSummary(promo)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Cakupan &amp; Kanal</p>
              <p className="mt-1 font-semibold text-[var(--text)]">
                {promo.outlet_name || "Semua Cabang"} · {CHANNEL_SCOPE_LABELS[promo.channel_scope]}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Masa Berlaku</p>
              <p className="mt-1 font-mono tabular-nums text-[var(--text)]">
                {formatDateId(promo.valid_from)} – {formatDateId(promo.valid_until)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Kuota</p>
              <p className="mt-1 font-mono font-bold tabular-nums text-[var(--text)]">
                {promo.quota_used} / {promo.quota_total ?? "∞"}
                {promo.max_uses_per_customer ? ` · maks ${promo.max_uses_per_customer}×/pelanggan` : ""}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Min. Belanja</p>
              <p className="mt-1 font-mono font-bold tabular-nums text-[var(--text)]">
                <MoneyText value={promo.min_order_amount} />
              </p>
            </div>
          </div>

          {promo.promo_type === "BUNDLE" ? (
            <div className="space-y-2 rounded-xl border border-[var(--border)] p-3">
              <p className="font-bold text-[var(--text)]">Syarat Paket Bundling</p>
              {promo.bundle_items.length === 0 ? (
                <p className="text-[var(--text-muted)]">Minimal {promo.bundle_min_qty} item produk apa saja di keranjang.</p>
              ) : (
                <ul className="space-y-1">
                  {promo.bundle_items.map((bi) => (
                    <li key={bi.product_variant_id} className="flex items-center justify-between rounded-lg bg-[var(--surface-elevated)]/50 px-2.5 py-1.5">
                      <span><strong className="font-mono">{Number(bi.required_qty)}×</strong> {bi.product_name} ({bi.variant_name})</span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">{bi.sku_code}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-[var(--text)]">Riwayat Pemakaian (Ledger)</h4>
              {canEdit ? (
                <Link href={`/promotions/${promo.id}/edit`}>
                  <ActionButton type="button" variant="secondary">Edit Kampanye</ActionButton>
                </Link>
              ) : null}
            </div>
            {redemptionsQuery.isLoading ? (
              <SkeletonBlock className="h-28 rounded-xl" />
            ) : redemptionsQuery.isError ? (
              <ErrorState message={redemptionsQuery.error.message} onRetry={() => void redemptionsQuery.refetch()} />
            ) : (redemptionsQuery.data?.data ?? []).length === 0 ? (
              <EmptyState title="Belum ada pesanan" description="Kode promo ini belum pernah digunakan pada transaksi mana pun." />
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {(redemptionsQuery.data?.data ?? []).map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-[var(--primary)]">{r.order_no}</p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {r.outlet_name} · {r.customer_name || "Pelanggan Umum"} · {r.channel}
                      </p>
                      {r.released_reason ? (
                        <p className="text-[10px] text-[var(--warning-fg)]">Kuota dikembalikan: {r.released_reason}</p>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono font-bold tabular-nums text-[var(--text)]">−<MoneyText value={r.discount_amount} /></p>
                      <StatusBadge
                        label={r.status === "APPLIED" ? "Terpakai" : "Dikembalikan"}
                        tone={r.status === "APPLIED" ? "success" : "warning"}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </DetailDrawer>
  );
}
