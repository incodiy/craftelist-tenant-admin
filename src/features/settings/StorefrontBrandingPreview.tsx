"use client";

import { CraftInspectTarget } from "@craftelist/ui";
import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";

interface StorefrontBrandingPreviewProps {
  businessName: string;
  timezone: string;
  taxEnabled: boolean;
  taxRatePct: string;
}

export function StorefrontBrandingPreview({
  businessName,
  timezone,
  taxEnabled,
  taxRatePct,
}: StorefrontBrandingPreviewProps) {
  const displayName = businessName.trim() || "Nama Toko Bakery";
  return (
    <CraftInspectTarget id="storefront-branding-header">
      <SurfaceCard elevated className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Pratinjau Header Storefront Ruang A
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
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            {taxEnabled
              ? `Pajak diterapkan di checkout: ${taxRatePct || "0"}%`
              : "Harga storefront belum termasuk pajak tambahan (0%)"}
          </p>
        </div>
      </SurfaceCard>
    </CraftInspectTarget>
  );
}
