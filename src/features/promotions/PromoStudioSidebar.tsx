"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  AlertTriangle,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Zap,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { TenantAuthOptions } from "@/lib/api-client";
import { previewPromotionMargin, type PromoChannelScope, type PromoType } from "@/lib/promotions-api";
import { CHANNEL_SCOPE_LABELS, computePromoDiscountAmount, formatDateId } from "./promotions-utils";

interface PromoStudioSidebarProps {
  auth: TenantAuthOptions;
  tenantId: string | null;
  canViewMargin: boolean;
  code: string;
  title: string;
  description: string;
  promoType: PromoType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  bundleMinQty: number;
  bundleSkuCount: number;
  quotaTotal: number | null;
  channelScope: PromoChannelScope;
  validUntil: string;
  taxEnabled: boolean;
  taxRatePct: number;
  serviceChargePct: number;
  bundleVariantIds: string[];
}

export function PromoStudioSidebar(p: PromoStudioSidebarProps) {
  const [sampleSubtotal, setSampleSubtotal] = useState("100000");
  const [sampleQty, setSampleQty] = useState("2");

  const subNum = Math.max(0, Number(sampleSubtotal) || 0);
  const qtyNum = Math.max(1, Math.round(Number(sampleQty) || 1));
  const discountPreview = computePromoDiscountAmount({
    subtotal: subNum,
    promoType: p.promoType,
    discountValue: p.discountValue,
    minOrderAmount: p.minOrderAmount,
    maxDiscountAmount: p.maxDiscountAmount,
    bundleMinQty: p.bundleMinQty,
    totalQty: qtyNum,
  });
  const netSub = Math.max(0, subNum - discountPreview);
  const service = (netSub * Math.max(0, p.serviceChargePct)) / 100;
  const tax = p.taxEnabled ? ((netSub + service) * Math.max(0, p.taxRatePct)) / 100 : 0;
  const total = netSub + service + tax;

  const canQueryMargin = Boolean(p.canViewMargin && p.tenantId && p.auth.token && p.discountValue > 0);
  const marginQuery = useQuery({
    queryKey: [
      "promo-margin-preview",
      p.tenantId,
      p.promoType,
      p.discountValue,
      p.minOrderAmount,
      p.maxDiscountAmount,
      p.bundleMinQty,
      qtyNum,
      p.bundleVariantIds.join(","),
    ],
    queryFn: () =>
      previewPromotionMargin(p.auth, {
        promo_type: p.promoType,
        discount_value: String(p.discountValue),
        min_order_amount: String(p.minOrderAmount),
        max_discount_amount: p.maxDiscountAmount ? String(p.maxDiscountAmount) : undefined,
        bundle_min_qty: p.bundleMinQty,
        sample_qty: qtyNum,
        product_variant_ids: p.bundleVariantIds.length > 0 ? p.bundleVariantIds : null,
      }),
    enabled: canQueryMargin,
    staleTime: 10_000,
  });

  const headline =
    p.promoType === "PERCENT"
      ? `Hemat ${p.discountValue || 0}%`
      : p.promoType === "BUNDLE"
        ? `Bundle Hemat Rp ${Math.round(p.discountValue || 0).toLocaleString("id-ID")}`
        : `Potongan Rp ${Math.round(p.discountValue || 0).toLocaleString("id-ID")}`;

  const marginRows = marginQuery.data?.data ?? [];
  const erodedCount = marginRows.filter((r) => r.is_margin_eroded).length;

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-2.5 border-[var(--primary)]/35 p-4">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
          <Zap className="h-3.5 w-3.5" /> Pratinjau Kartu Storefront
        </p>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-base font-bold leading-tight text-[var(--text)]">{headline}</p>
              <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--text)]">
                {p.title.trim() || "Judul kampanye belum diisi"}
              </p>
            </div>
            <span className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-[10px] font-bold text-[var(--primary)]">
              {p.code || "KODE"}
            </span>
          </div>
          {p.description.trim() ? (
            <p className="mt-1.5 line-clamp-2 text-[11px] text-[var(--text-muted)]">{p.description}</p>
          ) : null}
          <p className="mt-2 text-[10px] text-[var(--text-muted)]">
            Min. <MoneyText value={String(p.minOrderAmount || 0)} />
            {p.promoType === "PERCENT" && p.maxDiscountAmount
              ? ` · Maks. Rp ${Math.round(p.maxDiscountAmount).toLocaleString("id-ID")}`
              : ""}
            {p.quotaTotal ? ` · Sisa ${p.quotaTotal}` : " · ∞ Kuota"}
          </p>
          <div className="mt-2 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span>{CHANNEL_SCOPE_LABELS[p.channelScope]}</span>
            <span>s/d {p.validUntil ? formatDateId(`${p.validUntil}T23:59:59Z`) : "—"}</span>
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-4 text-xs">
        <p className="font-bold text-[var(--text)]">Simulasi Tagihan Contoh</p>
        <div className="grid grid-cols-[1fr_76px] gap-2">
          <label className="space-y-1">
            <span className="text-[10px] text-[var(--text-muted)]">Subtotal (Rp)</span>
            <FormattedNumberInput
              allowDecimal={false}
              value={sampleSubtotal}
              onValueChange={setSampleSubtotal}
              className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-[var(--text-muted)]">Qty Item</span>
            <FormattedNumberInput
              allowDecimal={false}
              value={sampleQty}
              onValueChange={setSampleQty}
              className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums"
            />
          </label>
        </div>
        <div className="space-y-1 border-t border-[var(--border)] pt-2 font-mono tabular-nums">
          <div className="flex justify-between text-[var(--text-muted)]"><span>Diskon</span><span className="text-[var(--success-fg)]">−<MoneyText value={String(Math.round(discountPreview))} /></span></div>
          {p.serviceChargePct > 0 ? <div className="flex justify-between text-[var(--text-muted)]"><span>Service ({p.serviceChargePct}%)</span><span><MoneyText value={String(Math.round(service))} /></span></div> : null}
          {p.taxEnabled && p.taxRatePct > 0 ? <div className="flex justify-between text-[var(--text-muted)]"><span>Pajak ({p.taxRatePct}%)</span><span><MoneyText value={String(Math.round(tax))} /></span></div> : null}
          <div className="flex justify-between border-t border-[var(--border)] pt-1.5 text-sm font-bold text-[var(--text)]"><span>Estimasi Total</span><span><MoneyText value={String(Math.round(total))} /></span></div>
        </div>
      </SurfaceCard>

      {p.canViewMargin ? (
        <SurfaceCard className="space-y-2.5 p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-[var(--text)]">Dampak Margin &amp; HPP (SP-06)</p>
            <StatusBadge
              label={erodedCount > 0 ? `${erodedCount} Erosi Margin` : "Margin Aman"}
              tone={erodedCount > 0 ? "danger" : "success"}
            />
          </div>
          {erodedCount > 0 ? (
            <p className="flex items-start gap-1.5 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-2 text-[11px] text-[var(--danger-fg)]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Sebagian SKU menghasilkan laba negatif/nol setelah promo. Kurangi nilai diskon atau naikkan min. belanja.</span>
            </p>
          ) : null}
          {!canQueryMargin ? (
            <p className="text-[11px] text-[var(--text-muted)]">Isi nilai diskon &gt; 0 untuk mensimulasikan margin tiap SKU dari DB.</p>
          ) : marginQuery.isLoading ? (
            <SkeletonBlock className="h-32 rounded-xl" />
          ) : marginQuery.isError ? (
            <ErrorState message={marginQuery.error.message} onRetry={() => void marginQuery.refetch()} />
          ) : (
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {marginRows.map((m) => (
                <div
                  key={m.product_variant_id}
                  className={`rounded-xl border px-2.5 py-2 ${
                    m.is_margin_eroded
                      ? "border-[var(--danger)]/45 bg-[var(--danger-bg)]/40"
                      : "border-[var(--border)] bg-[var(--surface-elevated)]/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-[var(--text)]">{m.product_name}</span>
                    {m.is_margin_eroded ? (
                      <span className="shrink-0 rounded bg-[var(--danger)] px-1.5 py-0.5 text-[9px] font-bold text-white">MARGIN_EROSION</span>
                    ) : (
                      <span className="shrink-0 font-mono text-[10px] text-[var(--success-fg)]">{Number(m.margin_after_pct).toFixed(1)}%</span>
                    )}
                  </div>
                  <div className="mt-0.5 flex justify-between font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                    <span>HPP <MoneyText value={m.unit_cogs} /> · Neto <MoneyText value={m.net_revenue_unit} /></span>
                    <span className={m.is_margin_eroded ? "font-bold text-[var(--danger-fg)]" : "text-[var(--success-fg)]"}>
                      Laba <MoneyText value={m.margin_after_unit} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
          {p.promoType === "BUNDLE" && p.bundleSkuCount > 0 ? (
            <p className="text-[10px] text-[var(--text-muted)]">Simulasi difokuskan ke {p.bundleSkuCount} SKU paket bundling yang dipilih.</p>
          ) : null}
        </SurfaceCard>
      ) : null}
    </div>
  );
}
