"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";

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

export function PaymentGatewayPanel() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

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
    enabled: Boolean(accessToken && activeTenantId),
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
      setMsg("Konfigurasi gateway tersimpan terenkripsi AES-256-GCM.");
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
      setMsg("Webhook token berhasil dirotasi.");
      void qc.invalidateQueries({ queryKey: ["tenant", "gateway"] });
    },
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengatur BYO Payment Gateway." />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold underline">Buka Halaman Login</Link>
      </SurfaceCard>
    );
  }
  if (metaQuery.isLoading) return <SkeletonBlock className="h-28 w-full" />;
  if (metaQuery.isError) return <ErrorState message={metaQuery.error.message} onRetry={() => void metaQuery.refetch()} />;

  return (
    <div className="space-y-4">
      {metaQuery.data?.data ? (
        <SurfaceCard className="flex items-center justify-between gap-2 text-sm">
          <div>
            <p className="font-semibold">{metaQuery.data.data.provider}</p>
            <p className="text-xs text-[var(--text-muted)]">
              Versi kunci: v{metaQuery.data.data.key_version} · API Key: {metaQuery.data.data.has_api_key ? "Tersimpan" : "Kosong"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge label={metaQuery.data.data.is_enabled ? "AKTIF" : "NONAKTIF"} tone={metaQuery.data.data.is_enabled ? "success" : "warning"} />
            <ActionButton onClick={() => setConfirmRotate(true)}>Rotasi Token</ActionButton>
          </div>
        </SurfaceCard>
      ) : null}

      {onceToken ? (
        <SurfaceCard className="space-y-1 text-xs">
          <p className="font-semibold">Simpan Webhook Token ini (hanya tampil sekali):</p>
          <p className="break-all font-mono">{onceToken}</p>
        </SurfaceCard>
      ) : null}
      {msg ? <p className="text-xs text-[var(--text-muted)]">{msg}</p> : null}

      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="space-y-3 text-sm"
      >
        <select value={provider} onChange={(e) => setProvider(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2">
          <option value="XENDIT">XENDIT</option>
          <option value="MIDTRANS">MIDTRANS</option>
        </select>
        <input required type="password" placeholder="API Key (disimpan terenkripsi)" value={apiKey} onChange={(e) => setApiKey(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
        <input required type="password" placeholder="Webhook Secret (disimpan terenkripsi)" value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} />
          <span>Aktifkan Gateway</span>
        </label>
        <ActionButton type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? "Menyimpan..." : "Simpan Konfigurasi"}
        </ActionButton>
      </form>

      <ConfirmDialog
        open={confirmRotate}
        title="Rotasi Webhook Token?"
        description="Token webhook lama akan langsung ditolak (HTTP 401)."
        confirmLabel="Rotasi Sekarang"
        onCancel={() => setConfirmRotate(false)}
        onConfirm={() => rotateMutation.mutate()}
      />
    </div>
  );
}
