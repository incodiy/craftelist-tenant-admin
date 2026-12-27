"use client";

import {
  ActionButton,
  Activity,
  AlertTriangle,
  Check,
  Copy,
  RotateCcw,
  Save,
  ShieldCheck,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  PROVIDER_META,
  type ConnectionPingResult,
  type GatewayEnvId,
  type GatewayOverviewDto,
  type GatewayProviderId,
  type GatewaySlotDto,
  type SlotDraftState,
  type WebhookOnceDto,
} from "./types";

interface GatewayStatusSidebarProps {
  overview: GatewayOverviewDto;
  slot: GatewaySlotDto;
  draft: SlotDraftState;
  dirty: boolean;
  saving: boolean;
  pinging: boolean;
  rotating: boolean;
  lastPing: ConnectionPingResult | null;
  onceResult: WebhookOnceDto | null;
  apiOrigin: string;
  copiedKey: string | null;
  onSelectSlot: (provider: GatewayProviderId, env: GatewayEnvId) => void;
  onSave: () => void;
  onPing: () => void;
  onRotate: () => void;
  onCopy: (text: string, key: string) => void;
}

export function GatewayStatusSidebar({
  overview,
  slot,
  draft,
  dirty,
  saving,
  pinging,
  rotating,
  lastPing,
  onceResult,
  apiOrigin,
  copiedKey,
  onSelectSlot,
  onSave,
  onPing,
  onRotate,
  onCopy,
}: GatewayStatusSidebarProps) {
  const activeUrl = slot.endpoints[0]?.url ?? "-";
  const baseWebhookUrl = onceResult
    ? `${apiOrigin}${onceResult.webhook_url_once}`
    : null;
  const espayInquiry = onceResult?.espay_inquiry_url_once
    ? `${apiOrigin}${onceResult.espay_inquiry_url_once}`
    : null;
  const espayNotify = onceResult?.espay_notify_url_once
    ? `${apiOrigin}${onceResult.espay_notify_url_once}`
    : null;

  return (
    <aside className="space-y-4 lg:sticky lg:top-20">
      <SurfaceCard className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-3">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
            Status &amp; Simpan Pengaturan
          </h2>
          <StatusBadge
            label={slot.is_configured ? `v${slot.key_version}` : "Baru"}
            tone={slot.is_configured ? "info" : "neutral"}
          />
        </div>

        <dl className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Provider Dipilih</dt>
            <dd className="font-bold text-[var(--text)]">{PROVIDER_META[slot.provider].name}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Environment</dt>
            <dd>
              <StatusBadge
                label={slot.environment}
                tone={slot.environment === "PRODUCTION" ? "success" : "warning"}
              />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Checkout Mode</dt>
            <dd className="font-semibold text-[var(--text)]">
              {draft.checkout_mode === "CORE_API" ? "Core API" : "Snap / Hosted"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Transfer Manual</dt>
            <dd className={overview.manual_transfer.is_enabled ? "font-bold text-[var(--success-fg)]" : "text-[var(--text-muted)]"}>
              {overview.manual_transfer.is_enabled ? "Aktif" : "Nonaktif"}
            </dd>
          </div>
          <div className="pt-1">
            <dt className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">Base URL Aktif</dt>
            <dd className="mt-0.5 truncate font-mono text-[11px] text-[var(--text)]" title={activeUrl}>
              {activeUrl}
            </dd>
          </div>
        </dl>

        {/* Full 6/6 Slot Matrix (fixes missing Espay bug from reference!) */}
        <div className="space-y-1.5 border-t border-[var(--border)]/70 pt-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Slot Kredensial Tersimpan (6/6)
          </p>
          <div className="space-y-1">
            {overview.slots.map((s) => {
              const isCurrent = s.provider === slot.provider && s.environment === slot.environment;
              return (
                <button
                  key={`${s.provider}-${s.environment}`}
                  type="button"
                  onClick={() => onSelectSlot(s.provider, s.environment)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] transition ${
                    isCurrent
                      ? "bg-[var(--primary)]/12 font-bold text-[var(--text)] ring-1 ring-[var(--primary)]/40"
                      : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    {PROVIDER_META[s.provider].name} {s.environment === "SANDBOX" ? "Sandbox" : "Production"}
                    {s.is_active_primary && s.is_enabled ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="Gateway Utama" />
                    ) : null}
                  </span>
                  <span className={s.is_configured ? "font-semibold text-[var(--success-fg)]" : "text-[var(--text-muted)]/70"}>
                    {s.is_configured ? "Tersimpan" : "Kosong"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {dirty ? (
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            Ada perubahan belum disimpan.
          </div>
        ) : null}

        <div className="space-y-2 pt-1">
          <ActionButton
            type="button"
            disabled={saving}
            onClick={onSave}
            className="min-h-10 w-full justify-center gap-1.5"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
          </ActionButton>
          <ActionButton
            type="button"
            variant="secondary"
            disabled={pinging || !slot.is_configured}
            onClick={onPing}
            className="min-h-10 w-full justify-center gap-1.5 text-xs"
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            {pinging
              ? "Menguji Koneksi..."
              : `Tes Koneksi (${PROVIDER_META[slot.provider].name} ${slot.environment.toLowerCase()})`}
          </ActionButton>
        </div>

        {lastPing || slot.last_test_status ? (
          <div
            className={`rounded-xl border px-3 py-2 text-[11px] ${
              (lastPing?.success ?? slot.last_test_status === "OK")
                ? "border-[var(--success)]/40 bg-[var(--success-bg)]/40 text-[var(--success-fg)]"
                : "border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 text-[var(--danger-fg)]"
            }`}
          >
            <div className="flex items-center justify-between font-bold">
              <span>{lastPing?.status ?? slot.last_test_status}</span>
              <span className="font-mono tabular-nums">
                {lastPing?.latency_ms ?? slot.last_test_latency_ms ?? 0} ms
              </span>
            </div>
            <p className="mt-0.5 opacity-90">{lastPing?.message ?? slot.last_test_message}</p>
          </div>
        ) : null}
      </SurfaceCard>

      {/* Dynamic Webhook URL Card */}
      <SurfaceCard className={`space-y-3 ${onceResult ? "border-amber-500/40 bg-amber-500/5" : ""}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            <h3 className="text-xs font-bold text-[var(--text)]">
              Webhook Callback ({PROVIDER_META[slot.provider].name})
            </h3>
          </div>
          {slot.is_configured ? (
            <button
              type="button"
              disabled={rotating}
              onClick={onRotate}
              className="inline-flex cursor-pointer items-center gap-1 text-[10px] font-semibold text-[var(--primary)] hover:underline disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Rotasi
            </button>
          ) : null}
        </div>

        {onceResult && baseWebhookUrl ? (
          <div className="space-y-2.5 text-[11px]">
            <p className="font-medium text-amber-300">
              Token baru hanya ditampilkan sekali! Salin ke dashboard {PROVIDER_META[slot.provider].name} ({onceResult.environment}).
            </p>
            {slot.provider === "ESPAY" && espayInquiry && espayNotify ? (
              <>
                <CopyBox label="Inquiry URL (Espay)" value={espayInquiry} copyKey="wh-inq" copiedKey={copiedKey} onCopy={onCopy} />
                <CopyBox label="Notification URL (Espay)" value={espayNotify} copyKey="wh-not" copiedKey={copiedKey} onCopy={onCopy} />
              </>
            ) : (
              <CopyBox label="Webhook Endpoint URL" value={baseWebhookUrl} copyKey="wh-url" copiedKey={copiedKey} onCopy={onCopy} />
            )}
            <CopyBox label="Token Mentah" value={onceResult.webhook_token} copyKey="wh-tok" copiedKey={copiedKey} onCopy={onCopy} />
          </div>
        ) : (
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            {slot.provider === "ESPAY"
              ? "Espay menggunakan 2 endpoint terpisah (Inquiry & Payment Notification) terproteksi token unik per slot. Klik Rotasi untuk membuat tautan baru."
              : `Simpan slot baru atau klik Rotasi untuk menerbitkan URL callback unik khusus ${PROVIDER_META[slot.provider].name} (${slot.environment}) dengan verifikasi native.`}
          </p>
        )}
      </SurfaceCard>
    </aside>
  );
}

function CopyBox({
  label,
  value,
  copyKey,
  copiedKey,
  onCopy,
}: {
  label: string;
  value: string;
  copyKey: string;
  copiedKey: string | null;
  onCopy: (text: string, key: string) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between font-semibold text-[var(--text)]">
        <span>{label}</span>
        <button
          type="button"
          onClick={() => onCopy(value, copyKey)}
          className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-[var(--primary)] hover:underline"
        >
          {copiedKey === copyKey ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copiedKey === copyKey ? "Disalin" : "Salin"}
        </button>
      </div>
      <p className="break-all rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--text)]">
        {value}
      </p>
    </div>
  );
}
