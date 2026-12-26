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
  ShieldAlert,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getRoleMeta } from "./staff-config";

interface GatewayMeta {
  provider: string;
  is_enabled: boolean;
  kyc_status: string;
  key_version: number;
  has_api_key: boolean;
  has_webhook_secret: boolean;
}

interface RotationDto {
  webhook_token: string;
  key_version: number;
}

const PROVIDER_OPTIONS = [
  { value: "XENDIT", label: "Xendit", description: "QRIS Dinamis, Virtual Account, dan E-Wallet" },
  { value: "MIDTRANS", label: "Midtrans", description: "Pembayaran Snap dan Core API" },
];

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
  const [onceToken, setOnceToken] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const metaQuery = useQuery({
    queryKey: ["tenant", "gateway", activeTenantId],
    queryFn: () => tenantRequest<GatewayMeta | null>("/settings/payment-gateway", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId && isOwner),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      tenantRequest<RotationDto>(
        "/settings/payment-gateway",
        {
          method: "PUT",
          body: JSON.stringify({ provider, is_enabled: isEnabled, api_key: apiKey, webhook_secret: webhookSecret }),
        },
        auth,
      ),
    onSuccess: (res) => {
      setOnceToken(res.data.webhook_token);
      setApiKey("");
      setWebhookSecret("");
      setMsg("Konfigurasi gateway tersimpan dengan enkripsi aman.");
      void qc.invalidateQueries({ queryKey: ["tenant", "gateway"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menyimpan gateway."),
  });

  const rotateMutation = useMutation({
    mutationFn: () =>
      tenantRequest<RotationDto>("/settings/payment-gateway/rotate-webhook-token", { method: "POST" }, auth),
    onSuccess: (res) => {
      setConfirmRotate(false);
      setOnceToken(res.data.webhook_token);
      setMsg("Token webhook berhasil diperbarui.");
      void qc.invalidateQueries({ queryKey: ["tenant", "gateway"] });
    },
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengatur pembayaran otomatis." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }
  if (!isOwner) {
    return (
      <SurfaceCard className="mx-auto max-w-xl space-y-2 p-6">
        <div className="flex items-center gap-2 text-[var(--danger-fg)]">
          <ShieldAlert className="h-5 w-5" />
          <h2 className="text-base font-bold">Eksklusif Pemilik Usaha</h2>
        </div>
        <p className="text-sm text-[var(--text-muted)]">
          Kredensial BYO Payment Gateway dan token webhook hanya dapat dilihat atau diubah oleh Pemilik Usaha. Peran Anda saat ini: {getRoleMeta(activeRole).label}.
        </p>
      </SurfaceCard>
    );
  }
  if (metaQuery.isLoading) return <SkeletonBlock className="h-28 w-full" />;
  if (metaQuery.isError) return <ErrorState message={metaQuery.error.message} onRetry={() => void metaQuery.refetch()} />;

  const meta = metaQuery.data?.data;

  return (
    <div className="space-y-4">
      {meta ? (
        <SurfaceCard className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            <p className="font-bold text-[var(--text)]">{meta.provider === "XENDIT" ? "Xendit" : "Midtrans"}</p>
            <p className="text-xs text-[var(--text-muted)]">
              Versi kunci: v{meta.key_version} · Kunci API: {meta.has_api_key ? "Tersimpan" : "Belum diisi"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge label={meta.is_enabled ? "Aktif" : "Nonaktif"} tone={meta.is_enabled ? "success" : "warning"} dot />
            <ActionButton onClick={() => setConfirmRotate(true)}>Rotasi Token</ActionButton>
          </div>
        </SurfaceCard>
      ) : null}

      {onceToken ? (
        <SurfaceCard className="space-y-1 border-[var(--warning)]/35 bg-[var(--warning-bg)]/40 text-xs">
          <p className="font-semibold text-[var(--warning-fg)]">Simpan token webhook ini (hanya ditampilkan sekali):</p>
          <p className="break-all font-mono text-[var(--text)]">{onceToken}</p>
        </SurfaceCard>
      ) : null}
      {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}

      <SurfaceCard className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Kredensial Provider Pembayaran</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Kunci API dan Webhook Secret dienkripsi di server dan tidak pernah ditampilkan kembali setelah disimpan.
          </p>
        </div>
        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4 text-sm"
        >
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
                Secret / Server API Key
              </label>
              <input
                id="gw-api-key"
                required
                type="password"
                autoComplete="new-password"
                placeholder="Masukkan API Key provider"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="gw-webhook-secret" className="block text-xs font-semibold text-[var(--text)]">
                Webhook Verification Secret
              </label>
              <input
                id="gw-webhook-secret"
                required
                type="password"
                autoComplete="new-password"
                placeholder="Masukkan Webhook Secret"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm"
              />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3.5 py-2.5">
            <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            <div>
              <span className="block text-sm font-semibold text-[var(--text)]">Aktifkan Gateway Otomatis</span>
              <span className="block text-[11px] text-[var(--text-muted)]">
                Pelanggan dapat membayar lewat QRIS dinamis, Virtual Account, dan E-Wallet di toko online.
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

      <ConfirmDialog
        open={confirmRotate}
        title="Rotasi Token Webhook?"
        description="Token webhook lama akan langsung tidak berlaku setelah rotasi."
        confirmLabel="Rotasi Sekarang"
        onCancel={() => setConfirmRotate(false)}
        onConfirm={() => rotateMutation.mutate()}
      />
    </div>
  );
}
