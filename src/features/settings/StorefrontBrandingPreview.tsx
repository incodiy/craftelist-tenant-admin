"use client";

import { useState } from "react";
import { CraftInspectTarget } from "@craftelist/ui";
import {
  ExternalLink,
  StatusBadge,
  normalizeHexColor,
  pickContrastTextColor,
  wcagContrastRatio,
} from "@craftelist/ui/primitives";
import { computeOrderPreview } from "@/lib/f6b-api";

interface StorefrontBrandingPreviewProps {
  businessName: string;
  slug?: string;
  timezone: string;
  logoPublicUrl?: string | null;
  heroBannerPublicUrl?: string | null;
  tagline?: string;
  brandPrimaryColor?: string;
  taxEnabled: boolean;
  taxRatePct: string;
  serviceChargePct?: string;
}

export function StorefrontBrandingPreview({
  businessName,
  slug,
  timezone,
  logoPublicUrl,
  heroBannerPublicUrl,
  tagline,
  brandPrimaryColor,
  taxEnabled,
  taxRatePct,
  serviceChargePct = "0",
}: StorefrontBrandingPreviewProps) {
  const [logoBroken, setLogoBroken] = useState(false);
  const [bannerBroken, setBannerBroken] = useState(false);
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
  const brandHex = normalizeHexColor(brandPrimaryColor);
  const brandFg = pickContrastTextColor(brandHex);
  const ratio = wcagContrastRatio(brandHex, brandFg);
  const storefrontBase = process.env.NEXT_PUBLIC_STOREFRONT_BASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const liveUrl = slug && storefrontBase ? `${storefrontBase}/s/${encodeURIComponent(slug)}` : null;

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
          <StatusBadge label={`AA ${ratio.toFixed(1)}:1`} tone={ratio >= 4.5 ? "success" : "warning"} dot />
        </div>

        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[#F7F3EA] text-[#2D241F]">
          <div className="relative h-24 w-full overflow-hidden bg-[#2D241F]">
            {heroBannerPublicUrl && !bannerBroken ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={heroBannerPublicUrl}
                alt={`Banner ${displayName}`}
                onError={() => setBannerBroken(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="h-full w-full opacity-80"
                style={{
                  background: `linear-gradient(135deg, ${brandHex} 0%, #2D241F 100%)`,
                }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
            <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-tight">{displayName}</p>
                {tagline?.trim() ? (
                  <p className="line-clamp-1 text-[10px] text-white/85">{tagline.trim()}</p>
                ) : null}
              </div>
              <span
                className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold"
                style={{ backgroundColor: brandHex, color: brandFg }}
              >
                Pesan
              </span>
            </div>
          </div>

          <div className="space-y-3 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                {logoPublicUrl && !logoBroken ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoPublicUrl}
                    alt={`Logo ${displayName}`}
                    onError={() => setLogoBroken(true)}
                    className="h-9 w-9 shrink-0 rounded-lg border border-[#2D241F]/10 object-cover"
                  />
                ) : (
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                    style={{ backgroundColor: brandHex, color: brandFg }}
                  >
                    {initials || "BK"}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-mono text-[10px] text-[#66584F]">
                    {slug ? `/s/${slug}` : "/s/nama-toko"} · {timezone || "Asia/Jakarta"}
                  </p>
                </div>
              </div>
              {liveUrl ? (
                <a
                  href={liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#2D241F]/15 bg-white px-2.5 py-1 text-[10px] font-semibold text-[#2D241F] hover:border-[#2D241F]/40"
                >
                  Lihat <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              ) : null}
            </div>

            <div className="space-y-1 border-t border-[#2D241F]/10 pt-2.5 text-[11px]">
              <p className="font-semibold text-[#66584F]">Simulasi Tagihan Rp 100.000:</p>
              <div className="flex justify-between font-mono tabular-nums">
                <span>Service ({safeSvc}%)</span>
                <span>Rp {Math.round(sample.serviceCharge).toLocaleString("id-ID")}</span>
              </div>
              <div className="flex justify-between font-mono tabular-nums">
                <span>Pajak ({taxEnabled ? `${safeTax}%` : "Non-PKP"})</span>
                <span>Rp {Math.round(sample.tax).toLocaleString("id-ID")}</span>
              </div>
              <div className="flex justify-between border-t border-[#2D241F]/10 pt-1 font-mono font-bold tabular-nums">
                <span>Total Akhir</span>
                <span>Rp {Math.round(sample.total).toLocaleString("id-ID")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </CraftInspectTarget>
  );
}
