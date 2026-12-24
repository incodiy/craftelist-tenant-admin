"use client";

import { CraftInspectTarget } from "@craftelist/ui";
import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { computeOrderPreview } from "@/lib/f6b-api";

interface StorefrontBrandingPreviewProps {
  businessName: string;
  timezone: string;
  taxEnabled: boolean;
  taxRatePct: string;
  serviceChargePct?: string;
}

export function StorefrontBrandingPreview({
  businessName,
  timezone,
  taxEnabled,
  taxRatePct,
  serviceChargePct = "0",
}: StorefrontBrandingPreviewProps) {
  const displayName = businessName.trim() || "Nama Toko Bakery";
  const sample = computeOrderPreview({
    subtotal: 100_000,
    discountValue: 0,
    promoType: null,
    minOrderAmount: 0,
    totalQty: 1,
    taxEnabled,
    taxRatePct: Number(taxRatePct || 0),
    serviceChargePct: Number(serviceChargePct || 0),
  });
  return (
    <CraftInspectTarget id="storefront-branding-header">
      <SurfaceCard elevated className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Pratinjau Header &amp; Simulasi Pajak Storefront / POS
          </span>
          <StatusBadge label="Live Preview" tone="success" />
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-lg font-bold">{displayName}</p>
              <p className="text-xs text-[var(--text-muted)]">
                Zona Waktu: {timezone || "Asia/Jakarta"}
              </p>
            </div>
            <span className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-xs font-semibold text-[var(--accent)]">
              Keranjang (0)
            </span>
          </div>
          <div className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-2 text-xs">
            <p className="font-semibold text-[var(--text-muted)]">
              Simulasi Tagihan Rp 100.000 (sinkron Web POS &amp; Storefront):
            </p>
            <div className="flex justify-between font-mono tabular-nums">
              <span>Service Charge ({serviceChargePct || "0"}%)</span>
              <span>Rp {Math.round(sample.serviceCharge).toLocaleString("id-ID")}</span>
            </div>
            <div className="flex justify-between font-mono tabular-nums">
              <span>Pajak PB1/PPN ({taxEnabled ? `${taxRatePct || "0"}%` : "0% Non-PKP"})</span>
              <span>Rp {Math.round(sample.tax).toLocaleString("id-ID")}</span>
            </div>
            <div className="flex justify-between font-mono font-bold tabular-nums">
              <span>Total Akhir</span>
              <span>Rp {Math.round(sample.total).toLocaleString("id-ID")}</span>
            </div>
          </div>
        </div>
      </SurfaceCard>
    </CraftInspectTarget>
  );
}
