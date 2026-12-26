"use client";

import { useState } from "react";
import { CraftInspectTarget } from "@craftelist/ui";
import { StatusBadge } from "@craftelist/ui/primitives";
import { computeOrderPreview } from "@/lib/f6b-api";

interface StorefrontBrandingPreviewProps {
  businessName: string;
  slug?: string;
  timezone: string;
  logoPublicUrl?: string | null;
  taxEnabled: boolean;
  taxRatePct: string;
  serviceChargePct?: string;
}

export function StorefrontBrandingPreview({
  businessName,
  slug,
  timezone,
  logoPublicUrl,
  taxEnabled,
  taxRatePct,
  serviceChargePct = "0",
}: StorefrontBrandingPreviewProps) {
  const [logoBroken, setLogoBroken] = useState(false);
  const displayName = businessName.trim() || "Nama Toko Bakery";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  const parsedTax = Number(taxRatePct);
  const parsedSvc = Number(serviceChargePct);
  const safeTax = Number.isFinite(parsedTax) && parsedTax >= 0 && parsedTax <= 100 ? parsedTax : 0;
  const safeSvc = Number.isFinite(parsedSvc) && parsedSvc >= 0 && parsedSvc <= 100 ? parsedSvc : 0;

  const sample = computeOrderPreview({
    subtotal: 100_000,
    discountValue: 0,
    promoType: null,
    minOrderAmount: 0,
    totalQty: 1,
    taxEnabled,
    taxRatePct: safeTax,
    serviceChargePct: safeSvc,
  });

  return (
    <CraftInspectTarget id="storefront-branding-header">
      <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Pratinjau Storefront &amp; POS
          </span>
          <StatusBadge label="Live Preview" tone="success" dot />
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {logoPublicUrl && !logoBroken ? (
                <img
                  src={logoPublicUrl}
                  alt={`Logo ${displayName}`}
                  onError={() => setLogoBroken(true)}
                  className="h-11 w-11 shrink-0 rounded-xl border border-[var(--border)] object-cover"
                />
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)]/15 text-sm font-bold text-[var(--primary)]">
                  {initials || "BK"}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-[var(--text)]">{displayName}</p>
                <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                  {slug ? `${slug}.craftelist.id` : "slug-toko.craftelist.id"} · {timezone || "Asia/Jakarta"}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[var(--primary)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
              Keranjang (0)
            </span>
          </div>

          <div className="mt-3 space-y-1.5 border-t border-[var(--border)]/70 pt-3 text-xs">
            <p className="font-semibold text-[var(--text-muted)]">
              Simulasi Tagihan Rp 100.000:
            </p>
            <div className="flex justify-between font-mono tabular-nums text-[var(--text)]">
              <span>Service Charge ({safeSvc}%)</span>
              <span>Rp {Math.round(sample.serviceCharge).toLocaleString("id-ID")}</span>
            </div>
            <div className="flex justify-between font-mono tabular-nums text-[var(--text)]">
              <span>Pajak PB1/PPN ({taxEnabled ? `${safeTax}%` : "0% Non-PKP"})</span>
              <span>Rp {Math.round(sample.tax).toLocaleString("id-ID")}</span>
            </div>
            <div className="flex justify-between border-t border-[var(--border)]/60 pt-1.5 font-mono font-bold tabular-nums text-[var(--text)]">
              <span>Total Akhir</span>
              <span>Rp {Math.round(sample.total).toLocaleString("id-ID")}</span>
            </div>
            <p className="pt-1 text-[10px] text-[var(--text-muted)]">
              Simulasi cepat; kalkulasi transaksi aktual 100% server-authoritative (rust_decimal).
            </p>
          </div>
        </div>
      </div>
    </CraftInspectTarget>
  );
}
