"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CraftInspector, CraftInspectTrigger } from "@craftelist/ui";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import {
  ActionButton,
  AlertTriangle,
  ContextualGuideBanner,
  CraftSelect,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  X,
} from "@craftelist/ui/primitives";
import { StorefrontBrandingPreview } from "@/features/settings/StorefrontBrandingPreview";
import { tenantRequest } from "@/lib/api-client";
import { uploadPublicImage } from "@/lib/media-api";
import { useTenantContextStore } from "@/stores/tenant-context";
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

type FeedbackState = { kind: "success" | "error"; text: string } | null;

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
  const [feedback, setFeedback] = useState<FeedbackState>(null);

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

  const updateMutation = useMutation({
    mutationFn: async () => {
      const next: TenantProfileFormValues = {
        business_name: businessName,
        timezone,
        tax_enabled: taxEnabled,
        tax_rate_pct: taxRate,
        service_charge_pct: servicePct,
        logo_asset_id: logoAssetId,
      };
      const err = validateProfileForm(next);
      if (err) throw new Error(err);
      const patch = initialValues ? diffProfilePatch(initialValues, next) : next;
      if (Object.keys(patch).length === 0) {
        return { skipped: true as const };
      }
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
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk melihat dan mengubah profil usaha."
        />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold text-[var(--primary)] hover:underline">
          Buka Halaman Login
        </Link>
      </div>
    );
  }
  if (query.isLoading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <SkeletonBlock className="h-80 w-full" />
        <SkeletonBlock className="h-64 w-full" />
      </div>
    );
  }
  if (query.isError) {
    return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  }

  const profile = query.data?.data;
  const taxRateNum = Number(taxRate);
  const showInactiveTaxNote = !taxEnabled && Number.isFinite(taxRateNum) && taxRateNum > 0;

  return (
    <CraftInspector>
      <div className="space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-[var(--text)]">Profil Usaha &amp; Pajak</h1>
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

        {!isEditable ? (
          <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/50 px-4 py-3 text-xs text-[var(--warning-fg)]">
            Mode baca saja — perubahan profil usaha dan tarif pajak hanya dapat dilakukan oleh peran{" "}
            <strong>Owner</strong> atau <strong>Admin Outlet</strong>.
          </div>
        ) : null}

        {feedback ? (
          <div
            role={feedback.kind === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.kind === "error"
                ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer opacity-80 hover:opacity-100">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            if (isEditable) updateMutation.mutate();
          }}
          className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]"
        >
          <div className="space-y-5">
            <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-sm font-bold text-[var(--text)]">Identitas &amp; Logo Brand</h2>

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
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none disabled:opacity-60"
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
            </section>

            <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-sm font-bold text-[var(--text)]">Zona Waktu &amp; Pengaturan Pajak (PRD-F-19)</h2>

              <CraftInspectTrigger id="storefront-branding-header">
                <CraftSelect
                  id="profile-timezone"
                  label="Zona Waktu Operasional &amp; Laporan"
                  value={timezone}
                  onChange={setTimezone}
                  disabled={!isEditable}
                  options={TIMEZONE_OPTIONS}
                />
              </CraftInspectTrigger>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--text)]">
                <input
                  type="checkbox"
                  disabled={!isEditable}
                  checked={taxEnabled}
                  onChange={(e) => setTaxEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--border)] accent-[var(--primary)]"
                />
                <span>Aktifkan Pajak Restoran / PPN (PB1)</span>
              </label>

              {showInactiveTaxNote ? (
                <div className="flex items-start gap-2 rounded-xl border border-[var(--warning)]/35 bg-[var(--warning-bg)]/40 px-3 py-2 text-xs text-[var(--warning-fg)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Saklar pajak sedang nonaktif — tarif tersimpan ({taxRate}%) tidak dibebankan di
                    POS maupun Storefront sampai saklar diaktifkan.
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
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 py-2 font-mono text-sm tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none disabled:opacity-60"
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
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 py-2 font-mono text-sm tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              {isEditable ? (
                <div className="flex justify-end border-t border-[var(--border)]/70 pt-3">
                  <ActionButton type="submit" disabled={updateMutation.isPending} className="min-h-10">
                    {updateMutation.isPending ? "Menyimpan..." : "Simpan Perubahan"}
                  </ActionButton>
                </div>
              ) : null}
            </section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-[76px] lg:self-start">
            <StorefrontBrandingPreview
              businessName={businessName}
              slug={profile?.slug}
              timezone={timezone}
              logoPublicUrl={logoUrl}
              taxEnabled={taxEnabled}
              taxRatePct={taxRate}
              serviceChargePct={servicePct}
            />

            {profile ? (
              <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Slug Storefront</span>
                  <span className="font-mono font-semibold text-[var(--text)]">{profile.slug}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Mode White-Label</span>
                  <span className="font-semibold text-[var(--text)]">
                    {profile.white_label_enabled ? "Aktif" : "Standar (Ruang A + Jelajah)"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border)]/60">
                  <span className="text-[var(--text-muted)]">Langganan &amp; Kuota</span>
                  <Link href="/settings/billing" className="font-semibold text-[var(--primary)] hover:underline">
                    Kelola Paket →
                  </Link>
                </div>
              </div>
            ) : null}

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
      </div>
    </CraftInspector>
  );
}
