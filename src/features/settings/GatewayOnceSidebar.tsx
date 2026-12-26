"use client";

import {
  Check,
  ContextualGuideBanner,
  Copy,
  ShieldCheck,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { getProviderLabel } from "./gateway-config";

export interface OnceWebhookResult {
  provider: string;
  webhook_token: string;
  webhook_url_once: string;
  key_version: number;
}

export function GatewayOnceSidebar({
  onceResult,
  fullWebhookUrl,
  copiedField,
  onCopy,
}: {
  onceResult: OnceWebhookResult | null;
  fullWebhookUrl: string | null;
  copiedField: "url" | "token" | null;
  onCopy: (value: string, field: "url" | "token") => void;
}) {
  return (
    <aside className="space-y-4 lg:sticky lg:top-20">
      {onceResult && fullWebhookUrl ? (
        <SurfaceCard className="space-y-3 border-[var(--warning)]/40 bg-[var(--warning-bg)]/30">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-[var(--warning-fg)]">
              URL &amp; Token Webhook ({getProviderLabel(onceResult.provider)} · v{onceResult.key_version})
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Hanya ditampilkan sekali. Salin dan tempel URL ini ke dashboard {getProviderLabel(onceResult.provider)} Anda.
            </p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text)]">
              <span>URL Endpoint Webhook</span>
              <button
                type="button"
                onClick={() => onCopy(fullWebhookUrl, "url")}
                className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline"
              >
                {copiedField === "url" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedField === "url" ? "Disalin" : "Salin URL"}
              </button>
            </div>
            <p className="break-all rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-mono text-[11px] text-[var(--text)]">
              {fullWebhookUrl}
            </p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text)]">
              <span>Token Mentah</span>
              <button
                type="button"
                onClick={() => onCopy(onceResult.webhook_token, "token")}
                className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline"
              >
                {copiedField === "token" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedField === "token" ? "Disalin" : "Salin"}
              </button>
            </div>
            <p className="break-all rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-mono text-[11px] text-[var(--text)]">
              {onceResult.webhook_token}
            </p>
          </div>
        </SurfaceCard>
      ) : (
        <SurfaceCard className="space-y-2">
          <div className="flex items-center gap-2 text-[var(--success-fg)]">
            <ShieldCheck className="h-4 w-4" />
            <h2 className="text-sm font-bold text-[var(--text)]">Brankas Kredensial Aman</h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            API Key dan Webhook Secret dienkripsi AES-256-GCM sebelum disimpan. Role webhook database tidak memiliki izin membaca kolom API Key.
          </p>
        </SurfaceCard>
      )}

      <ContextualGuideBanner
        storageKey="tenant-payment-gateway"
        compact
        title="Panduan Setup Webhook"
        summary="Gunakan header signature x-craftelist-signature (HMAC-SHA256) saat menguji endpoint webhook Anda."
        items={[
          { term: "Rotasi Per Provider", description: "Rotasi token Xendit tidak memengaruhi token Midtrans (dan sebaliknya)." },
          { term: "Nonaktifkan Cepat", description: "Gunakan tombol Nonaktifkan untuk mematikan gateway tanpa mengetik ulang API Key." },
        ]}
      />
    </aside>
  );
}
