"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CraftInspector, CraftInspectTrigger } from "@craftelist/ui";
import { PageHeader } from "@/components/PageHeader";
import { StickyFormLayout, StickyFormSkeleton } from "@/components/StickyFormLayout";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import {
  ActionButton,
  AlertTriangle,
  ContextualGuideBanner,
  CraftSelect,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  NoticeCallout,
  Save,
  SectionCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { StorefrontBrandingPreview } from "@/features/settings/StorefrontBrandingPreview";
import { StorefrontBrandingSection } from "@/features/settings/StorefrontBrandingSection";
import { tenantRequest } from "@/lib/api-client";
import { uploadPublicImage } from "@/lib/media-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { SettingsSubNav, type SettingsFeedbackState } from "./SettingsSubNav";
import { TenantBenchmarkMarginField } from "./TenantBenchmarkMarginField";
import {
  canEditProfile,
  diffProfilePatch,
  labelTenantStatus,
  TIMEZONE_OPTIONS,
  toneForTenantStatus,
  validateProfileForm,
  type TenantProfileFormValues,
} from "./profile-config";

interface TenantProfileDto {
  id: string;
  slug: string;
  business_name: string;
  timezone: string;
  tax_enabled: boolean;
  tax_rate_pct: string;
  service_charge_pct: string;
  default_benchmark_margin_pct?: string;
  status: string;
  white_label_enabled: boolean;
  logo_asset_id?: string | null;
  logo_public_url?: string | null;
  hero_banner_asset_id?: string | null;
  hero_banner_public_url?: string | null;
  tagline?: string | null;
  story_html?: string | null;
  brand_primary_color?: string | null;
  display_font_key?: string | null;
  whatsapp_number?: string | null;
  instagram_handle?: string | null;
}

export function TenantProfileForm() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const isEditable = !activeRole || canEditProfile(activeRole);

  const query = useQuery({
    queryKey: ["tenant", "profile", activeTenantId],
    queryFn: () => tenantRequest<TenantProfileDto>("/tenant/profile", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const [initialValues, setInitialValues] = useState<TenantProfileFormValues | null>(null);
  const [businessName, setBusinessName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Jakarta");
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxRate, setTaxRate] = useState("0");
  const [servicePct, setServicePct] = useState("0");
  const [benchmarkMargin, setBenchmarkMargin] = useState("36");
  const [logoAssetId, setLogoAssetId] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [heroBannerAssetId, setHeroBannerAssetId] = useState<string | null>(null);
  const [heroBannerUrl, setHeroBannerUrl] = useState<string | null>(null);
  const [tagline, setTagline] = useState("");
  const [storyHtml, setStoryHtml] = useState("");
  const [brandPrimaryColor, setBrandPrimaryColor] = useState("#A95335");
  const [displayFontKey, setDisplayFontKey] = useState("PLUS_JAKARTA");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  useEffect(() => {
    const p = query.data?.data;
    if (!p) return;
    const vals: TenantProfileFormValues = {
      business_name: p.business_name,
      timezone: p.timezone,
      tax_enabled: p.tax_enabled,
      tax_rate_pct: p.tax_rate_pct,
      service_charge_pct: p.service_charge_pct,
      default_benchmark_margin_pct: p.default_benchmark_margin_pct ?? "36",
      logo_asset_id: p.logo_asset_id ?? null,
      hero_banner_asset_id: p.hero_banner_asset_id ?? null,
      tagline: p.tagline ?? "",
      story_html: p.story_html ?? "",
      brand_primary_color: p.brand_primary_color ?? "#A95335",
      display_font_key: p.display_font_key ?? "PLUS_JAKARTA",
      whatsapp_number: p.whatsapp_number ?? "",
      instagram_handle: p.instagram_handle ?? "",
    };
    setInitialValues(vals);
    setBusinessName(vals.business_name);
    setTimezone(vals.timezone);
    setTaxEnabled(vals.tax_enabled);
    setTaxRate(vals.tax_rate_pct);
    setServicePct(vals.service_charge_pct);
    setBenchmarkMargin(vals.default_benchmark_margin_pct);
    setLogoAssetId(vals.logo_asset_id);
    setLogoUrl(p.logo_public_url ?? null);
    setHeroBannerAssetId(vals.hero_banner_asset_id);
    setHeroBannerUrl(p.hero_banner_public_url ?? null);
    setTagline(vals.tagline);
    setStoryHtml(vals.story_html);
    setBrandPrimaryColor(vals.brand_primary_color);
    setDisplayFontKey(vals.display_font_key);
    setWhatsappNumber(vals.whatsapp_number);
    setInstagramHandle(vals.instagram_handle);
  }, [query.data]);

  const currentValues: TenantProfileFormValues = {
    business_name: businessName,
    timezone,
    tax_enabled: taxEnabled,
    tax_rate_pct: taxRate,
    service_charge_pct: servicePct,
    default_benchmark_margin_pct: benchmarkMargin,
    logo_asset_id: logoAssetId,
    hero_banner_asset_id: heroBannerAssetId,
    tagline,
    story_html: storyHtml,
    brand_primary_color: brandPrimaryColor,
    display_font_key: displayFontKey,
    whatsapp_number: whatsappNumber,
    instagram_handle: instagramHandle,
  };
  const isDirty = initialValues ? Object.keys(diffProfilePatch(initialValues, currentValues)).length > 0 : false;
  useUnsavedChangesGuard(isDirty);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const err = validateProfileForm(currentValues);
      if (err) throw new Error(err);
      const patch = initialValues ? diffProfilePatch(initialValues, currentValues) : currentValues;
      if (Object.keys(patch).length === 0) return { skipped: true as const };
      await tenantRequest<TenantProfileDto>(
        "/tenant/profile",
        { method: "PATCH", body: JSON.stringify(patch) },
        auth,
      );
      return { skipped: false as const };
    },
    onSuccess: (res) => {
      setFeedback({
        kind: "success",
        text: res.skipped
          ? "Tidak ada perubahan yang perlu disimpan."
          : "Profil usaha, logo, dan pengaturan pajak berhasil diperbarui.",
      });
      void qc.invalidateQueries({ queryKey: ["tenant", "profile"] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memperbarui profil usaha.",
      }),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk melihat dan mengubah profil usaha." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">Masuk ke Craftelist →</Link>
      </SurfaceCard>
    );
  }

  const profile = query.data?.data;
  const taxRateNum = Number(taxRate);
  const showInactiveTaxNote = !taxEnabled && Number.isFinite(taxRateNum) && taxRateNum > 0;

  return (
    <CraftInspector>
      <section className="space-y-5">
        <PageHeader
          title="Profil Usaha & Pajak"
          subtitle="Atur identitas brand, logo Storefront, zona waktu pelaporan, pajak PB1/PPN, dan service charge."
          scopeBadge={<TenantScopeBadge />}
          actions={
            profile ? (
              <StatusBadge
                label={labelTenantStatus(profile.status)}
                tone={toneForTenantStatus(profile.status)}
                dot
              />
            ) : null
          }
        />

        <SettingsSubNav />

        {!isEditable ? (
          <NoticeCallout tone="warning">
            Mode baca saja — perubahan profil usaha dan tarif pajak hanya dapat dilakukan oleh peran{" "}
            <strong>Owner</strong> atau <strong>Admin Outlet</strong>.
          </NoticeCallout>
        ) : null}

        <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

        {query.isLoading ? (
          <StickyFormSkeleton />
        ) : query.isError ? (
          <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
        ) : (
          <form
            onSubmit={(e: FormEvent<HTMLFormElement>) => {
              e.preventDefault();
              if (isEditable) updateMutation.mutate();
            }}
          >
            <StickyFormLayout
              sidebar={
                <>
                  <SurfaceCard className="space-y-4">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-3">
                      <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                        Status &amp; Simpan Perubahan
                      </h2>
                      <StatusBadge label={isEditable ? "Editable" : "Read-Only"} tone={isEditable ? "info" : "neutral"} />
                    </div>

                    {profile ? (
                      <dl className="space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[var(--text-muted)]">Slug Storefront</dt>
                          <dd className="truncate font-mono font-semibold text-[var(--text)]">{profile.slug}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[var(--text-muted)]">Zona Waktu</dt>
                          <dd className="font-mono text-[var(--text)]">{timezone}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[var(--text-muted)]">Mode White-Label</dt>
                          <dd className="font-semibold text-[var(--text)]">
                            {profile.white_label_enabled ? "Aktif" : "Standar"}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t border-[var(--border)]/70 pt-2">
                          <dt className="text-[var(--text-muted)]">Langganan &amp; Kuota</dt>
                          <dd>
                            <Link href="/settings/billing" className="font-semibold text-[var(--primary)] hover:underline">
                              Kelola Paket →
                            </Link>
                          </dd>
                        </div>
                      </dl>
                    ) : null}

                    {isDirty ? (
                      <NoticeCallout
                        tone="warning"
                        icon={<AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        className="px-3 py-2 text-[11px]"
                      >
                        Ada perubahan belum disimpan.
                      </NoticeCallout>
                    ) : null}

                    {isEditable ? (
                      <ActionButton
                        type="submit"
                        disabled={updateMutation.isPending}
                        className="min-h-10 w-full justify-center gap-1.5"
                      >
                        <Save className="h-4 w-4" aria-hidden="true" />
                        {updateMutation.isPending ? "Menyimpan..." : "Simpan Perubahan"}
                      </ActionButton>
                    ) : null}
                  </SurfaceCard>

                  <StorefrontBrandingPreview
                    businessName={businessName}
                    slug={profile?.slug}
                    timezone={timezone}
                    logoPublicUrl={logoUrl}
                    heroBannerPublicUrl={heroBannerUrl}
                    tagline={tagline}
                    brandPrimaryColor={brandPrimaryColor}
                    taxEnabled={taxEnabled}
                    taxRatePct={taxRate}
                    serviceChargePct={servicePct}
                  />

                  <ContextualGuideBanner
                    compact
                    storageKey="settings-profile"
                    title="Panduan Profil & Pajak"
                    summary="Perubahan tersimpan ke audit log dan langsung disinkronkan ke Web POS, Storefront, serta laporan Laba Rugi."
                    items={[
                      {
                        term: "Zona Waktu",
                        description: "Menentukan batas hari harian pada laporan penjualan, shift kasir, dan Laba Rugi.",
                      },
                      {
                        term: "Non-PKP",
                        description: "Biarkan saklar pajak nonaktif (0%) jika usaha Anda belum memungut PB1/PPN.",
                      },
                    ]}
                  />
                </>
              }
            >
              <SectionCard
                step={1}
                title="Identitas & Logo Brand"
                subtitle="Gunakan nama usaha resmi dan logo persegi beresolusi baik untuk menjaga konsistensi merek."
                aside={<span className="text-[11px] text-[var(--text-muted)]">Tampil di Storefront &amp; struk POS</span>}
              >
                <div className="space-y-1.5">
                  <label htmlFor="profile-business-name" className="block text-xs font-semibold text-[var(--text)]">
                    Nama Usaha <span className="text-[var(--danger-fg)]">*</span>
                  </label>
                  <CraftInspectTrigger id="storefront-branding-header">
                    <input
                      id="profile-business-name"
                      required
                      disabled={!isEditable}
                      maxLength={160}
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Contoh: Oven Ibu Bakery"
                      className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none disabled:opacity-60"
                    />
                  </CraftInspectTrigger>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--text)]">Logo Brand (Tampil di Storefront)</p>
                  <TenantImageUploadField
                    auth={auth}
                    mediaKind="TENANT_LOGO"
                    selectedAssetId={logoAssetId}
                    visibility="public_media_assets"
                    valueUrl={logoUrl}
                    valueLabel="Logo Bakery"
                    helperText="Format JPEG, PNG, atau WebP persegi. Disimpan immutable di CDN publik."
                    disabled={!isEditable}
                    onUpload={(file, onProgress) => uploadPublicImage(auth, file, "TENANT_LOGO", onProgress)}
                    onUploaded={(res) => {
                      setLogoAssetId(res.id);
                      setLogoUrl(res.url);
                    }}
                    onRemove={() => {
                      setLogoAssetId(null);
                      setLogoUrl(null);
                    }}
                  />
                </div>
              </SectionCard>

              <SectionCard
                step={2}
                title="Zona Waktu & Pengaturan Pajak (PRD-F-19)"
                subtitle="Batas cut-off laporan harian dan perhitungan pajak otomatis di POS maupun Storefront."
                aside={<StatusBadge label={taxEnabled ? "PKP Aktif" : "Non-PKP"} tone={taxEnabled ? "success" : "neutral"} dot />}
              >
                <CraftInspectTrigger id="storefront-branding-header">
                  <CraftSelect
                    id="profile-timezone"
                    label="Zona Waktu Operasional & Laporan"
                    value={timezone}
                    onChange={setTimezone}
                    disabled={!isEditable}
                    options={TIMEZONE_OPTIONS}
                  />
                </CraftInspectTrigger>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-4">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-bold text-[var(--text)]">Aktifkan Pajak Restoran / PPN (PB1)</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Jika nonaktif, POS &amp; Storefront tidak memungut pajak meskipun tarif tersimpan.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Aktifkan Pajak Restoran / PPN (PB1)"
                    disabled={!isEditable}
                    checked={taxEnabled}
                    onChange={(e) => setTaxEnabled(e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-[var(--primary)] disabled:cursor-not-allowed"
                  />
                </div>

                {showInactiveTaxNote ? (
                  <NoticeCallout
                    tone="warning"
                    icon={<AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  >
                    Saklar pajak sedang nonaktif — tarif tersimpan ({taxRate}%) tidak dibebankan di POS maupun Storefront sampai saklar diaktifkan.
                  </NoticeCallout>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="profile-tax-rate" className="block text-xs font-semibold text-[var(--text)]">
                      Tarif Pajak PB1/PPN (%)
                    </label>
                    <input
                      id="profile-tax-rate"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      disabled={!isEditable}
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value)}
                      className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none disabled:opacity-60"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="profile-service-charge" className="block text-xs font-semibold text-[var(--text)]">
                      Biaya Layanan / Service Charge (%)
                    </label>
                    <input
                      id="profile-service-charge"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      disabled={!isEditable}
                      value={servicePct}
                      onChange={(e) => setServicePct(e.target.value)}
                      className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none disabled:opacity-60"
                    />
                  </div>
                  <TenantBenchmarkMarginField value={benchmarkMargin} disabled={!isEditable} onChange={setBenchmarkMargin} />
                </div>
              </SectionCard>

              <StorefrontBrandingSection
                auth={auth}
                disabled={!isEditable}
                storyEditorKey={profile?.id ?? "loading"}
                heroBannerAssetId={heroBannerAssetId}
                heroBannerUrl={heroBannerUrl}
                tagline={tagline}
                storyHtml={storyHtml}
                brandPrimaryColor={brandPrimaryColor}
                displayFontKey={displayFontKey}
                whatsappNumber={whatsappNumber}
                instagramHandle={instagramHandle}
                onChangeHeroBanner={(id, url) => {
                  setHeroBannerAssetId(id);
                  setHeroBannerUrl(url);
                }}
                onChangeTagline={setTagline}
                onChangeStoryHtml={setStoryHtml}
                onChangeBrandColor={setBrandPrimaryColor}
                onChangeDisplayFont={setDisplayFontKey}
                onChangeWhatsapp={setWhatsappNumber}
                onChangeInstagram={setInstagramHandle}
              />
            </StickyFormLayout>
          </form>
        )}
      </section>
    </CraftInspector>
  );
}
