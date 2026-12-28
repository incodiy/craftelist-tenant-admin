"use client";

import dynamic from "next/dynamic";
import {
  BRAND_COLOR_PRESETS,
  CraftSelect,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
  isValidHexColor,
  normalizeHexColor,
  pickContrastTextColor,
  wcagContrastRatio,
  STOREFRONT_DISPLAY_FONTS,
} from "@craftelist/ui/primitives";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import type { TenantAuthOptions } from "@/lib/api-client";
import { uploadPublicImage } from "@/lib/media-api";

const CraftEditor = dynamic(() => import("@craftelist/ui").then((m) => m.CraftEditor), {
  ssr: false,
  loading: () => <SkeletonBlock className="h-44 w-full rounded-xl" />,
});

export interface StorefrontBrandingSectionProps {
  auth: TenantAuthOptions;
  disabled: boolean;
  storyEditorKey?: string;
  heroBannerAssetId: string | null;
  heroBannerUrl: string | null;
  tagline: string;
  storyHtml: string;
  brandPrimaryColor: string;
  displayFontKey: string;
  whatsappNumber: string;
  instagramHandle: string;
  onChangeHeroBanner: (id: string | null, url: string | null) => void;
  onChangeTagline: (value: string) => void;
  onChangeStoryHtml: (value: string) => void;
  onChangeBrandColor: (value: string) => void;
  onChangeDisplayFont: (value: string) => void;
  onChangeWhatsapp: (value: string) => void;
  onChangeInstagram: (value: string) => void;
}

const FONT_OPTIONS = STOREFRONT_DISPLAY_FONTS.map((f) => ({
  value: f.key,
  label: f.label,
}));

export function StorefrontBrandingSection({
  auth,
  disabled,
  storyEditorKey = "story-editor",
  heroBannerAssetId,
  heroBannerUrl,
  tagline,
  storyHtml,
  brandPrimaryColor,
  displayFontKey,
  whatsappNumber,
  instagramHandle,
  onChangeHeroBanner,
  onChangeTagline,
  onChangeStoryHtml,
  onChangeBrandColor,
  onChangeDisplayFont,
  onChangeWhatsapp,
  onChangeInstagram,
}: StorefrontBrandingSectionProps) {
  const safeHex = normalizeHexColor(brandPrimaryColor);
  const contrastFg = pickContrastTextColor(safeHex);
  const ratio = wcagContrastRatio(safeHex, contrastFg);
  const isHexValid = !brandPrimaryColor.trim() || isValidHexColor(brandPrimaryColor);
  const contrastOk = ratio >= 4.5;

  const inputCls =
    "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none disabled:opacity-60";

  return (
    <SectionCard
      step={3}
      title="Etalase Editorial & Identitas Publik"
      subtitle="Atur banner hero, kisah brand, warna aksen berstandar kontras WCAG AA, font judul, dan kontak WhatsApp/Instagram toko."
      aside={
        <StatusBadge
          label={`Kontras ${ratio.toFixed(1)}:1`}
          tone={contrastOk ? "success" : "warning"}
          dot
        />
      }
    >
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-[var(--text)]">
          Banner Hero Storefront (Rasio 16:9 / 21:9 Disarankan)
        </p>
        <TenantImageUploadField
          auth={auth}
          mediaKind="STOREFRONT_BANNER"
          selectedAssetId={heroBannerAssetId}
          visibility="public_media_assets"
          valueUrl={heroBannerUrl}
          valueLabel="Banner Hero Storefront"
          helperText="Foto horizontal produk/dapur bakery Anda (maks 5 MB, JPEG/PNG/WebP). Disimpan immutable di CDN publik."
          disabled={disabled}
          onUpload={(file, onProgress) =>
            uploadPublicImage(auth, file, "STOREFRONT_BANNER", onProgress)
          }
          onUploaded={(res) => onChangeHeroBanner(res.id, res.url)}
          onRemove={() => onChangeHeroBanner(null, null)}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="profile-tagline" className="text-xs font-semibold text-[var(--text)]">
            Tagline Singkat Toko
          </label>
          <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
            {tagline.length}/180
          </span>
        </div>
        <input
          id="profile-tagline"
          disabled={disabled}
          maxLength={180}
          value={tagline}
          onChange={(e) => onChangeTagline(e.target.value)}
          placeholder="Contoh: Dipanggang hangat setiap pagi dengan mentega asli tanpa pengawet."
          className={inputCls}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="profile-brand-color" className="block text-xs font-semibold text-[var(--text)]">
            Warna Utama Brand (Hex)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pilih warna utama brand"
              disabled={disabled}
              value={safeHex}
              onChange={(e) => onChangeBrandColor(e.target.value.toUpperCase())}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent p-0.5 disabled:opacity-60"
            />
            <input
              id="profile-brand-color"
              disabled={disabled}
              maxLength={7}
              value={brandPrimaryColor}
              onChange={(e) => onChangeBrandColor(e.target.value.toUpperCase())}
              placeholder="#A95335"
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          {!isHexValid ? (
            <p className="text-[11px] text-[var(--danger-fg)]">
              Gunakan format hex 6 digit, misalnya #A95335.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {BRAND_COLOR_PRESETS.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                disabled={disabled}
                title={preset.label}
                onClick={() => onChangeBrandColor(preset.hex)}
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] font-medium text-[var(--text)] transition hover:border-[var(--primary)] disabled:opacity-50"
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-black/10"
                  style={{ backgroundColor: preset.hex }}
                />
                {preset.label.split(" ")[0]}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {contrastOk
              ? `Lolos WCAG AA (${ratio.toFixed(1)}:1). Teks tombol otomatis ${contrastFg}.`
              : `Kontras rendah (${ratio.toFixed(1)}:1) — warna teks akan disesuaikan otomatis.`}
          </p>
        </div>

        <div className="space-y-2">
          <CraftSelect
            id="profile-display-font"
            label="Gaya Huruf Judul Storefront"
            value={displayFontKey || "PLUS_JAKARTA"}
            onChange={onChangeDisplayFont}
            disabled={disabled}
            options={FONT_OPTIONS}
          />
          <p className="text-[11px] text-[var(--text-muted)]">
            Teks isi &amp; nominal harga tetap memakai Plus Jakarta Sans &amp; JetBrains Mono agar mudah dibaca.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="profile-whatsapp" className="block text-xs font-semibold text-[var(--text)]">
            Nomor WhatsApp Utama Toko
          </label>
          <input
            id="profile-whatsapp"
            type="tel"
            disabled={disabled}
            maxLength={24}
            value={whatsappNumber}
            onChange={(e) => onChangeWhatsapp(e.target.value)}
            placeholder="Contoh: 6281220001122"
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="profile-instagram" className="block text-xs font-semibold text-[var(--text)]">
            Instagram Toko (opsional)
          </label>
          <input
            id="profile-instagram"
            disabled={disabled}
            maxLength={64}
            value={instagramHandle}
            onChange={(e) => onChangeInstagram(e.target.value)}
            placeholder="Contoh: ovenibubakery"
            className={`${inputCls} font-mono`}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-[var(--text)]">
          Kisah Brand / Tentang Kami (Tampil di Halaman Toko)
        </p>
        <div className={disabled ? "pointer-events-none opacity-60" : undefined}>
          <CraftEditor
            key={storyEditorKey}
            height={200}
            initialContent={storyHtml}
            onChange={({ html }) => onChangeStoryHtml(html)}
          />
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">
          HTML disanitasi ganda (ammonia di server + DOMPurify saat tampil di pelanggan).
        </p>
      </div>
    </SectionCard>
  );
}
