"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CraftInspector, CraftInspectTrigger } from "@craftelist/ui";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import {
  ActionButton,
  AlertTriangle,
  ContextualGuideBanner,
  CraftSelect,
  EmptyState,
  ErrorState,
  Save,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { StorefrontBrandingPreview } from "@/features/settings/StorefrontBrandingPreview";
import { tenantRequest } from "@/lib/api-client";
import { uploadPublicImage } from "@/lib/media-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  SettingsFeedbackBanner,
  SettingsSubNav,
  type SettingsFeedbackState,
} from "./SettingsSubNav";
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
  status: string;
  white_label_enabled: boolean;
  logo_asset_id?: string | null;
  logo_public_url?: string | null;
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
  const [logoAssetId, setLogoAssetId] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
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
      logo_asset_id: p.logo_asset_id ?? null,
    };
    setInitialValues(vals);
    setBusinessName(vals.business_name);
    setTimezone(vals.timezone);
    setTaxEnabled(vals.tax_enabled);
    setTaxRate(vals.tax_rate_pct);
    setServicePct(vals.service_charge_pct);
    setLogoAssetId(vals.logo_asset_id);
    setLogoUrl(p.logo_public_url ?? null);
  }, [query.data]);

  const currentValues: TenantProfileFormValues = {
    business_name: businessName,
    timezone,
    tax_enabled: taxEnabled,
    tax_rate_pct: taxRate,
    service_charge_pct: servicePct,
    logo_asset_id: logoAssetId,
  };
  const isDirty = initialValues ? Object.keys(diffProfilePatch(initialValues, currentValues)).length > 0 : false;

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
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk melihat dan mengubah profil usaha."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const profile = query.data?.data;
  const taxRateNum = Number(taxRate);
  const showInactiveTaxNote = !taxEnabled && Number.isFinite(taxRateNum) && taxRateNum > 0;

  return (
    <CraftInspector>
      <section className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-[var(--text)]">Profil Usaha &amp; Pajak</h1>
              <TenantScopeBadge />
            </div>
            <p className="text-sm text-[var(--text-muted)]">
              Atur identitas brand, logo Storefront, zona waktu pelaporan, pajak PB1/PPN, dan service charge.
            </p>
          </div>
          {profile ? (
            <StatusBadge
              label={labelTenantStatus(profile.status)}
              tone={toneForTenantStatus(profile.status)}
              dot
            />
          ) : null}
        </header>

        <SettingsSubNav />

        {!isEditable ? (
          <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/50 px-4 py-3 text-xs text-[var(--warning-fg)]">
            Mode baca saja — perubahan profil usaha dan tarif pajak hanya dapat dilakukan oleh peran{" "}
            <strong>Owner</strong> atau <strong>Admin Outlet</strong>.
          </div>
        ) : null}

        <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

        {query.isLoading ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <SkeletonBlock className="h-96 w-full rounded-2xl" />
            <SkeletonBlock className="h-80 w-full rounded-2xl" />
          </div>
        ) : query.isError ? (
          <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
        ) : (
          <form
            onSubmit={(e: FormEvent<HTMLFormElement>) => {
              e.preventDefault();
              if (isEditable) updateMutation.mutate();
            }}
            className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
          >
            <div className="space-y-5">
              <SurfaceCard className="space-y-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
                      1. Identitas &amp; Logo Brand
                    </h2>
                    <span className="text-[11px] text-[var(--text-muted)]">Tampil di Storefront &amp; struk POS</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Gunakan nama usaha resmi dan logo persegi beresolusi baik untuk menjaga konsistensi merek.
                  </p>
                </div>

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
              </SurfaceCard>

              <SurfaceCard className="space-y-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
                      2. Zona Waktu &amp; Pengaturan Pajak (PRD-F-19)
                    </h2>
                    <StatusBadge label={taxEnabled ? "PKP Aktif" : "Non-PKP"} tone={taxEnabled ? "success" : "neutral"} dot />
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Batas cut-off laporan harian dan perhitungan pajak otomatis di POS maupun Storefront.
                  </p>
                </div>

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
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                    <span>
                      Saklar pajak sedang nonaktif — tarif tersimpan ({taxRate}%) tidak dibebankan di POS maupun Storefront sampai saklar diaktifkan.
                    </span>
                  </div>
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
                </div>
              </SurfaceCard>
            </div>

            <aside className="space-y-4 lg:sticky lg:top-20">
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
                  <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                    Ada perubahan belum disimpan.
                  </div>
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
            </aside>
          </form>
        )}
      </section>
    </CraftInspector>
  );
}
