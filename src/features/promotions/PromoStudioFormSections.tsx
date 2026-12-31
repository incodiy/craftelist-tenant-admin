"use client";

import {
  ActionButton,
  CraftDateInput,
  CraftSelect,
  InfoTooltip,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { OutletDto } from "@/lib/outlets-api";
import type { BundleItemDto, PromoChannelScope, PromoCodeCheck, PromoType } from "@/lib/promotions-api";
import { generatePromoCodeFromTitle } from "./promotions-utils";

interface PromoStudioFormSectionsProps {
  isEdit: boolean;
  canGlobal: boolean;
  visibleOutlets: OutletDto[];
  title: string;
  description: string;
  code: string;
  codeTrim: string;
  checkData?: PromoCodeCheck;
  promoType: PromoType;
  discountValue: string;
  minOrder: string;
  hasMaxDisc: boolean;
  maxDisc: string;
  bundleMinQty: string;
  bundleItems: BundleItemDto[];
  outletId: string;
  channelScope: PromoChannelScope;
  validFrom: string;
  validUntil: string;
  unlimitedQuota: boolean;
  quotaTotal: string;
  hasCustomerLimit: boolean;
  maxUsesCustomer: string;
  isActive: boolean;
  onSetTitle: (v: string) => void;
  onSetDescription: (v: string) => void;
  onSetCode: (v: string) => void;
  onSetPromoType: (v: PromoType) => void;
  onSetDiscountValue: (v: string) => void;
  onSetMinOrder: (v: string) => void;
  onSetHasMaxDisc: (v: boolean) => void;
  onSetMaxDisc: (v: string) => void;
  onSetBundleMinQty: (v: string) => void;
  onUpdateBundleQty: (idx: number, qty: string) => void;
  onRemoveBundleItem: (idx: number) => void;
  onOpenPicker: () => void;
  onSetOutletId: (v: string) => void;
  onSetChannelScope: (v: PromoChannelScope) => void;
  onSetValidFrom: (v: string) => void;
  onSetValidUntil: (v: string) => void;
  onSetUnlimitedQuota: (v: boolean) => void;
  onSetQuotaTotal: (v: string) => void;
  onSetHasCustomerLimit: (v: boolean) => void;
  onSetMaxUsesCustomer: (v: string) => void;
  onSetIsActive: (v: boolean) => void;
}

export function PromoStudioFormSections(p: PromoStudioFormSectionsProps) {
  return (
    <div className="space-y-4 text-xs">
      <SurfaceCard className="space-y-3 p-5">
        <h2 className="text-sm font-bold text-[var(--text)]">1. Identitas &amp; Kode Voucher</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold text-[var(--text)]">Judul Kampanye</span>
            <input
              maxLength={120}
              placeholder="Mis. Diskon Akhir Pekan Bakery"
              value={p.title}
              onChange={(e) => p.onSetTitle(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
          <div className="space-y-1 sm:col-span-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--text)]">Kode Voucher *</span>
              {!p.isEdit && p.codeTrim.length >= 3 && p.checkData ? (
                <StatusBadge
                  label={p.checkData.available ? "Unik & tersedia" : p.checkData.reason ?? "Tidak tersedia"}
                  tone={p.checkData.available ? "success" : "danger"}
                />
              ) : null}
            </div>
            <div className="flex gap-2">
              <input
                required
                disabled={p.isEdit}
                placeholder="HEMAT10"
                value={p.code}
                onChange={(e) => p.onSetCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                className="min-h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm uppercase disabled:opacity-60"
              />
              {!p.isEdit ? (
                <ActionButton type="button" variant="secondary" onClick={() => p.onSetCode(generatePromoCodeFromTitle(p.title, p.promoType))}>
                  Generate
                </ActionButton>
              ) : null}
            </div>
          </div>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold text-[var(--text)]">Deskripsi / Syarat &amp; Ketentuan</span>
            <textarea
              rows={2}
              maxLength={600}
              placeholder="Ditampilkan pada kartu voucher pelanggan di Storefront..."
              value={p.description}
              onChange={(e) => p.onSetDescription(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
            />
          </label>
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-5">
        <h2 className="text-sm font-bold text-[var(--text)]">2. Skema &amp; Batas Diskon</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <CraftSelect
            id="studio-promo-type"
            label="Tipe Promo"
            value={p.promoType}
            disabled={p.isEdit}
            onChange={(v) => p.onSetPromoType(v as PromoType)}
            options={[
              { value: "PERCENT", label: "Persentase (%)" },
              { value: "FIXED_AMOUNT", label: "Nominal Tetap (Rp)" },
              { value: "BUNDLE", label: "Bundling Paket" },
            ]}
          />
          <label className="space-y-1">
            <span className="flex items-center gap-1 font-semibold text-[var(--text)]">
              {p.promoType === "PERCENT" ? "Persentase Diskon (%) *" : "Nominal Potongan (Rp) *"}
              <InfoTooltip content={p.promoType === "PERCENT" ? "Nilai 1–100%. Aktifkan plafon maksimal agar potongan tidak menggerus margin pesanan besar." : "Potongan langsung (otomatis dibatasi agar tidak melebihi subtotal)."} />
            </span>
            <FormattedNumberInput
              required
              allowDecimal={p.promoType === "PERCENT"}
              value={p.discountValue}
              onValueChange={p.onSetDiscountValue}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[var(--text)]">Min. Belanja (Rp)</span>
            <FormattedNumberInput
              allowDecimal={false}
              value={p.minOrder}
              onValueChange={p.onSetMinOrder}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
            />
          </label>
          {p.promoType === "PERCENT" ? (
            <div className="space-y-1.5">
              <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--text)]">
                <input type="checkbox" checked={p.hasMaxDisc} onChange={(e) => p.onSetHasMaxDisc(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                Batasi Plafon Maks. Potongan (Rp)
              </label>
              {p.hasMaxDisc ? (
                <FormattedNumberInput
                  allowDecimal={false}
                  value={p.maxDisc}
                  onValueChange={p.onSetMaxDisc}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                />
              ) : null}
            </div>
          ) : null}
        </div>

        {p.promoType === "BUNDLE" ? (
          <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[var(--text)]">Komposisi Paket Bundling</p>
                <p className="text-[11px] text-[var(--text-muted)]">Kosongkan SKU untuk mode bebas (min. qty apa saja), atau pilih SKU wajib.</p>
              </div>
              <ActionButton type="button" variant="secondary" onClick={p.onOpenPicker}>+ Tambah SKU Paket</ActionButton>
            </div>
            {p.bundleItems.length === 0 ? (
              <label className="block max-w-[200px] space-y-1">
                <span className="font-semibold text-[var(--text)]">Min. Qty Item Bebas</span>
                <FormattedNumberInput allowDecimal={false} value={p.bundleMinQty} onValueChange={p.onSetBundleMinQty} className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums" />
              </label>
            ) : (
              <div className="space-y-1.5">
                {p.bundleItems.map((bi, idx) => (
                  <div key={bi.product_variant_id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[var(--text)]">{bi.product_name} — {bi.variant_name}</p>
                      <p className="font-mono text-[10px] text-[var(--text-muted)]">{bi.sku_code}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <FormattedNumberInput
                        allowDecimal={false}
                        value={String(Number(bi.required_qty))}
                        onValueChange={(v) => p.onUpdateBundleQty(idx, v || "1")}
                        className="h-8 w-16 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-center font-mono text-xs tabular-nums"
                      />
                      <button type="button" onClick={() => p.onRemoveBundleItem(idx)} className="text-[var(--danger-fg)] hover:opacity-75" aria-label="Hapus item paket">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-5">
        <h2 className="text-sm font-bold text-[var(--text)]">3. Cakupan, Kuota &amp; Masa Berlaku</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <CraftSelect
            id="studio-outlet"
            label="Berlaku di Outlet"
            value={p.outletId}
            onChange={p.onSetOutletId}
            options={[
              ...(p.canGlobal ? [{ value: "", label: "Semua Cabang (Global)" }] : []),
              ...p.visibleOutlets.map((o) => ({ value: o.id, label: o.name })),
            ]}
          />
          <CraftSelect
            id="studio-channel"
            label="Kanal Berlaku"
            value={p.channelScope}
            onChange={(v) => p.onSetChannelScope(v as PromoChannelScope)}
            options={[
              { value: "ALL", label: "Semua Kanal (POS + Storefront)" },
              { value: "POS", label: "Kasir / POS Saja" },
              { value: "STOREFRONT", label: "Storefront Online Saja" },
            ]}
          />
          <div className="space-y-1">
            <label className="block font-semibold text-[var(--text)]">Mulai Berlaku *</label>
            <CraftDateInput ariaLabel="Tanggal mulai promo" value={p.validFrom} allowClear={false} required onChange={p.onSetValidFrom} />
          </div>
          <div className="space-y-1">
            <label className="block font-semibold text-[var(--text)]">Berakhir *</label>
            <CraftDateInput ariaLabel="Tanggal berakhir promo" value={p.validUntil} min={p.validFrom} allowClear={false} required onChange={p.onSetValidUntil} />
          </div>
          <div className="space-y-1.5">
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--text)]">
              <input type="checkbox" checked={p.unlimitedQuota} onChange={(e) => p.onSetUnlimitedQuota(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              Kuota Total Tanpa Batas (∞)
            </label>
            {!p.unlimitedQuota ? (
              <FormattedNumberInput allowDecimal={false} value={p.quotaTotal} onValueChange={p.onSetQuotaTotal} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums" />
            ) : null}
          </div>
          <div className="space-y-1.5">
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--text)]">
              <input type="checkbox" checked={p.hasCustomerLimit} onChange={(e) => p.onSetHasCustomerLimit(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              Batasi Pemakaian / Pelanggan
            </label>
            {p.hasCustomerLimit ? (
              <FormattedNumberInput allowDecimal={false} value={p.maxUsesCustomer} onValueChange={p.onSetMaxUsesCustomer} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums" />
            ) : null}
          </div>
          <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--text)] sm:col-span-2">
            <input type="checkbox" checked={p.isActive} onChange={(e) => p.onSetIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            Aktifkan kampanye segera (sesuai periode berlaku)
          </label>
        </div>
      </SurfaceCard>
    </div>
  );
}
