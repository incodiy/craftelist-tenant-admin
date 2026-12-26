"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  EmptyState,
  ErrorState,
  Power,
  RotateCcw,
  ShieldAlert,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { readApiBaseUrl } from "@/lib/env";
import { useTenantContextStore } from "@/stores/tenant-context";
import { GatewayOnceSidebar, type OnceWebhookResult } from "./GatewayOnceSidebar";
import {
  buildFullWebhookUrl,
  formatGatewayTimestamp,
  getKycStatusMeta,
  getProviderLabel,
  PROVIDER_OPTIONS,
  validateGatewayForm,
} from "./gateway-config";
import { getRoleMeta } from "./staff-config";

interface GatewayMeta {
  provider: string;
  is_enabled: boolean;
  kyc_status: string;
  key_version: number;
  has_api_key: boolean;
  has_webhook_secret: boolean;
  updated_at: string;
}

type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function PaymentGatewayPanel() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const isOwner = activeRole === "OWNER";

  const [provider, setProvider] = useState("XENDIT");
  const [apiKey, setApiKey] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [isEnabled, setIsEnabled] = useState(true);
  const [onceResult, setOnceResult] = useState<OnceWebhookResult | null>(null);
  const [copiedField, setCopiedField] = useState<"url" | "token" | null>(null);
  const [confirmRotateProvider, setConfirmRotateProvider] = useState<string | null>(null);
  const [confirmDeleteProvider, setConfirmDeleteProvider] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const providersQuery = useQuery({
    queryKey: ["tenant", "gateway-providers", activeTenantId],
    queryFn: () =>
      tenantRequest<GatewayMeta[]>("/settings/payment-gateway/providers", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId && isOwner),
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["tenant", "gateway-providers"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "gateway"] });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      tenantRequest<OnceWebhookResult>(
        "/settings/payment-gateway",
        {
          method: "PUT",
          body: JSON.stringify({
            provider,
            is_enabled: isEnabled,
            api_key: apiKey.trim(),
            webhook_secret: webhookSecret.trim(),
          }),
        },
        auth,
      ),
    onSuccess: (res) => {
      setOnceResult(res.data);
      setApiKey("");
      setWebhookSecret("");
      setFeedback({
        kind: "success",
        text: `Konfigurasi ${getProviderLabel(res.data.provider)} tersimpan (v${res.data.key_version}). Salin token & URL webhook di panel kanan.`,
      });
      invalidate();
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan konfigurasi gateway.",
      }),
  });

  const rotateMutation = useMutation({
    mutationFn: (targetProvider: string) =>
      tenantRequest<OnceWebhookResult>(
        "/settings/payment-gateway/rotate-webhook-token",
        { method: "POST", body: JSON.stringify({ provider: targetProvider }) },
        auth,
      ),
    onSuccess: (res) => {
      setConfirmRotateProvider(null);
      setOnceResult(res.data);
      setFeedback({
        kind: "success",
        text: `Token webhook ${getProviderLabel(res.data.provider)} berhasil dirotasi (v${res.data.key_version}).`,
      });
      invalidate();
    },
    onError: (err) => {
      setConfirmRotateProvider(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal merotasi token webhook.",
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (args: { provider: string; is_enabled: boolean }) =>
      tenantRequest<GatewayMeta>(
        `/settings/payment-gateway/${args.provider}`,
        { method: "PATCH", body: JSON.stringify({ is_enabled: args.is_enabled }) },
        auth,
      ),
    onSuccess: (res) => {
      setFeedback({
        kind: "success",
        text: `${getProviderLabel(res.data.provider)} berhasil ${res.data.is_enabled ? "diaktifkan" : "dinonaktifkan"}.`,
      });
      invalidate();
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengubah status provider.",
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (targetProvider: string) =>
      tenantRequest<null>(`/settings/payment-gateway/${targetProvider}`, { method: "DELETE" }, auth),
    onSuccess: (_, targetProvider) => {
      setConfirmDeleteProvider(null);
      if (onceResult?.provider === targetProvider) setOnceResult(null);
      setFeedback({
        kind: "success",
        text: `Provider ${getProviderLabel(targetProvider)} berhasil diputuskan.`,
      });
      invalidate();
    },
    onError: (err) => {
      setConfirmDeleteProvider(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memutuskan provider.",
      });
    },
  });

  const copyText = (value: string, field: "url" | "token") => {
    void navigator.clipboard
      .writeText(value)
      .then(() => {
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 1800);
      })
      .catch(() => {
        setFeedback({ kind: "error", text: "Gagal menyalin ke clipboard. Salin secara manual." });
      });
  };

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk mengatur pembayaran otomatis."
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

  if (!isOwner) {
    return (
      <section className="space-y-4">
        <header>
          <h1 className="text-2xl font-bold">BYO Payment Gateway</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kredensial gateway otomatis bersifat eksklusif untuk Pemilik Usaha.
          </p>
        </header>
        <SurfaceCard className="space-y-2 p-6">
          <div className="flex items-center gap-2 text-[var(--danger-fg)]">
            <ShieldAlert className="h-5 w-5" />
            <h2 className="text-base font-bold">Eksklusif Pemilik Usaha</h2>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Kredensial API Key, Webhook Secret, dan token webhook hanya dapat diakses oleh Pemilik Usaha. Peran Anda saat ini: {getRoleMeta(activeRole).label}.
          </p>
        </SurfaceCard>
      </section>
    );
  }

  const providers = providersQuery.data?.data ?? [];
  const fullWebhookUrl = onceResult
    ? buildFullWebhookUrl(readApiBaseUrl(), onceResult.webhook_url_once)
    : null;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const err = validateGatewayForm({ provider, apiKey, webhookSecret });
    if (err) {
      setFeedback({ kind: "error", text: err });
      return;
    }
    saveMutation.mutate();
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">BYO Payment Gateway</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola Xendit &amp; Midtrans terpisah dengan enkripsi AES-256-GCM dan rotasi webhook token per provider.
          </p>
        </div>
        <StatusBadge label="Eksklusif Owner" tone="info" dot />
      </header>

      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)]/40 text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <div className="space-y-3">
            <h2 className="text-base font-bold text-[var(--text)]">Provider Terhubung</h2>
            {providersQuery.isLoading ? (
              <SkeletonBlock className="h-28 w-full rounded-2xl" />
            ) : providersQuery.isError ? (
              <ErrorState
                message={providersQuery.error.message}
                onRetry={() => void providersQuery.refetch()}
              />
            ) : providers.length === 0 ? (
              <SurfaceCard>
                <EmptyState
                  title="Belum ada provider terhubung"
                  description="Tambahkan kredensial Xendit atau Midtrans di formulir bawah untuk menerima pembayaran otomatis."
                />
              </SurfaceCard>
            ) : (
              <div className="space-y-3">
                {providers.map((cfg) => {
                  const kycMeta = getKycStatusMeta(cfg.kyc_status);
                  return (
                    <SurfaceCard key={cfg.provider} className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-[var(--text)]">
                              {getProviderLabel(cfg.provider)}
                            </h3>
                            <StatusBadge
                              label={cfg.is_enabled ? "Aktif" : "Nonaktif"}
                              tone={cfg.is_enabled ? "success" : "warning"}
                              dot
                            />
                            <StatusBadge label={`KYC: ${kycMeta.label}`} tone={kycMeta.tone} />
                          </div>
                          <p className="text-xs text-[var(--text-muted)]">
                            Versi kunci: <span className="font-mono font-semibold text-[var(--text)]">v{cfg.key_version}</span> · API Key:{" "}
                            <span className="font-semibold text-[var(--text)]">{cfg.has_api_key ? "Tersimpan" : "Kosong"}</span> · Webhook Secret:{" "}
                            <span className="font-semibold text-[var(--text)]">{cfg.has_webhook_secret ? "Tersimpan" : "Kosong"}</span>
                          </p>
                          <p className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                            Diperbarui: {formatGatewayTimestamp(cfg.updated_at)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={toggleMutation.isPending}
                            onClick={() =>
                              toggleMutation.mutate({ provider: cfg.provider, is_enabled: !cfg.is_enabled })
                            }
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)] disabled:opacity-50"
                          >
                            <Power className="h-3.5 w-3.5" />
                            {cfg.is_enabled ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                          <button
                            type="button"
                            disabled={rotateMutation.isPending}
                            onClick={() => setConfirmRotateProvider(cfg.provider)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)] disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Rotasi
                          </button>
                          <button
                            type="button"
                            aria-label={`Putus ${getProviderLabel(cfg.provider)}`}
                            disabled={deleteMutation.isPending}
                            onClick={() => setConfirmDeleteProvider(cfg.provider)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--danger)]/40 text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]/40 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </SurfaceCard>
                  );
                })}
              </div>
            )}
          </div>

          <SurfaceCard className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[var(--text)]">Tambah / Perbarui Kredensial Provider</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Menyimpan kredensial baru akan merotasi token webhook khusus provider tersebut dan menyembunyikan secret di server.
              </p>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <CraftSelect
                id="gw-provider"
                label="Provider Pembayaran"
                value={provider}
                onChange={setProvider}
                options={PROVIDER_OPTIONS}
              />
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="gw-api-key" className="block text-xs font-semibold text-[var(--text)]">
                    Secret / Server API Key *
                  </label>
                  <input
                    id="gw-api-key"
                    required
                    type="password"
                    autoComplete="new-password"
                    placeholder="Masukkan API Key provider"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="gw-webhook-secret" className="block text-xs font-semibold text-[var(--text)]">
                    Webhook Verification Secret *
                  </label>
                  <input
                    id="gw-webhook-secret"
                    required
                    type="password"
                    autoComplete="new-password"
                    placeholder="Masukkan Webhook Secret"
                    value={webhookSecret}
                    onChange={(e) => setWebhookSecret(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3.5 py-2.5">
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                <div>
                  <span className="block text-sm font-semibold text-[var(--text)]">Aktifkan Gateway Otomatis</span>
                  <span className="block text-[11px] text-[var(--text-muted)]">
                    Aktifkan pembayaran QRIS dinamis, Virtual Account, dan E-Wallet di toko online.
                  </span>
                </div>
              </label>
              <div className="flex justify-end">
                <ActionButton type="submit" disabled={saveMutation.isPending} className="min-h-10 px-6">
                  {saveMutation.isPending ? "Menyimpan..." : "Simpan Konfigurasi"}
                </ActionButton>
              </div>
            </form>
          </SurfaceCard>
        </div>

        <GatewayOnceSidebar
          onceResult={onceResult}
          fullWebhookUrl={fullWebhookUrl}
          copiedField={copiedField}
          onCopy={copyText}
        />
      </div>

      <ConfirmDialog
        open={Boolean(confirmRotateProvider)}
        title={`Rotasi Token ${confirmRotateProvider ? getProviderLabel(confirmRotateProvider) : ""}?`}
        description="URL dan token webhook lama untuk provider ini akan langsung tidak berlaku setelah rotasi."
        confirmLabel={rotateMutation.isPending ? "Merotasi..." : "Rotasi Sekarang"}
        onCancel={() => setConfirmRotateProvider(null)}
        onConfirm={() => {
          if (confirmRotateProvider) rotateMutation.mutate(confirmRotateProvider);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteProvider)}
        title={`Putus ${confirmDeleteProvider ? getProviderLabel(confirmDeleteProvider) : ""}?`}
        description="Konfigurasi provider ini akan dinonaktifkan dan diarsipkan. Anda dapat menghubungkannya kembali kapan saja."
        confirmLabel={deleteMutation.isPending ? "Memutuskan..." : "Putus Provider"}
        onCancel={() => setConfirmDeleteProvider(null)}
        onConfirm={() => {
          if (confirmDeleteProvider) deleteMutation.mutate(confirmDeleteProvider);
        }}
      />
    </section>
  );
}
