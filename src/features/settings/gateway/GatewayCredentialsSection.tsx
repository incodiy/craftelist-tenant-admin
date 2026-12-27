"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  checkKeyPrefixWarning,
  PROVIDER_META,
  type GatewayEnvId,
  type GatewayProviderId,
  type GatewaySlotDto,
  type SlotDraftState,
} from "./types";

interface GatewayCredentialsSectionProps {
  provider: GatewayProviderId;
  environment: GatewayEnvId;
  slot: GatewaySlotDto;
  draft: SlotDraftState;
  onPatchDraft: (patch: Partial<SlotDraftState>) => void;
}

function SecretInput({
  id,
  label,
  hint,
  savedHint,
  isSaved,
  value,
  placeholder,
  warning,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  savedHint?: string | null;
  isSaved: boolean;
  value: string;
  placeholder: string;
  warning?: string | null;
  onChange: (v: string) => void;
}) {
  const [reveal, setReveal] = useState(false);
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <label htmlFor={id} className="text-xs font-semibold text-[var(--text)]">
          {label}
        </label>
        {isSaved ? (
          <span className="rounded-full bg-[var(--success-bg)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--success-fg)]">
            Tersimpan {savedHint || "••••"}
          </span>
        ) : (
          <span className="text-[10px] font-medium text-[var(--text-muted)]">Belum tersimpan</span>
        )}
      </div>
      <div className="relative flex items-center">
        <input
          id={id}
          type={reveal ? "text" : "password"}
          autoComplete="new-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={isSaved ? "Kosongkan untuk mempertahankan key lama" : placeholder}
          className={`min-h-10 w-full rounded-xl border bg-[var(--surface)] pl-3.5 pr-10 font-mono text-xs text-[var(--text)] focus:outline-none ${
            warning
              ? "border-amber-500 focus:border-amber-400"
              : "border-[var(--border)] focus:border-[var(--primary)]"
          }`}
        />
        <button
          type="button"
          aria-label={reveal ? "Sembunyikan" : "Tampilkan"}
          onClick={() => setReveal((r) => !r)}
          className="absolute right-2.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          {reveal ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      </div>
      {warning ? (
        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          {warning}
        </p>
      ) : (
        <p className="text-[11px] text-[var(--text-muted)]">{hint}</p>
      )}
    </div>
  );
}

export function GatewayCredentialsSection({
  provider,
  environment,
  slot,
  draft,
  onPatchDraft,
}: GatewayCredentialsSectionProps) {
  const clientWarn = checkKeyPrefixWarning(provider, environment, "client_key", draft.public_client_key);
  const apiWarn = checkKeyPrefixWarning(provider, environment, "api_key", draft.api_key);
  const isProd = environment === "PRODUCTION";

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
            2. Kredensial {PROVIDER_META[provider].name} ({environment})
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={`SLOT: ${provider}:${environment}`} tone={isProd ? "warning" : "info"} />
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            AES-256-GCM Encrypted
          </span>
        </div>
      </div>

      {provider === "MIDTRANS" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="gw-mid-merchant" className="block text-xs font-semibold text-[var(--text)]">
              Merchant ID
            </label>
            <input
              id="gw-mid-merchant"
              value={draft.merchant_id}
              onChange={(e) => onPatchDraft({ merchant_id: e.target.value })}
              placeholder="Contoh: M417942383"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
            <p className="text-[11px] text-[var(--text-muted)]">ID Merchant Midtrans dari MAP Dashboard.</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="gw-mid-client" className="block text-xs font-semibold text-[var(--text)]">
              Client Key
            </label>
            <input
              id="gw-mid-client"
              value={draft.public_client_key}
              onChange={(e) => onPatchDraft({ public_client_key: e.target.value })}
              placeholder={isProd ? "Mid-client-..." : "SB-Mid-client-..."}
              className={`min-h-10 w-full rounded-xl border bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] focus:outline-none ${
                clientWarn ? "border-amber-500" : "border-[var(--border)] focus:border-[var(--primary)]"
              }`}
            />
            {clientWarn ? (
              <p className="text-[11px] font-medium text-amber-400">{clientWarn}</p>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)]">
                Prefix {isProd ? "Mid-client-..." : "SB-Mid-client-..."} untuk Midtrans Snap.
              </p>
            )}
          </div>
          <div className="md:col-span-2">
            <SecretInput
              id="gw-mid-server"
              label="Server Key (API & Validasi SHA-512 Webhook)"
              hint={`Prefix ${isProd ? "Mid-server-..." : "SB-Mid-server-..."}. Disinkronkan aman untuk verifikasi SHA-512 webhook tanpa membuka akses API key.`}
              savedHint={slot.api_key_hint}
              isSaved={slot.has_api_key}
              value={draft.api_key}
              placeholder={isProd ? "Mid-server-..." : "SB-Mid-server-..."}
              warning={apiWarn}
              onChange={(v) => onPatchDraft({ api_key: v })}
            />
          </div>
        </div>
      ) : null}

      {provider === "XENDIT" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="gw-xen-pub" className="block text-xs font-semibold text-[var(--text)]">
              Public API Key (Client Key)
            </label>
            <input
              id="gw-xen-pub"
              value={draft.public_client_key}
              onChange={(e) => onPatchDraft({ public_client_key: e.target.value })}
              placeholder={isProd ? "xnd_public_production_..." : "xnd_public_development_..."}
              className={`min-h-10 w-full rounded-xl border bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] focus:outline-none ${
                clientWarn ? "border-amber-500" : "border-[var(--border)] focus:border-[var(--primary)]"
              }`}
            />
            {clientWarn ? (
              <p className="text-[11px] font-medium text-amber-400">{clientWarn}</p>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)]">
                Prefix {isProd ? "xnd_public_production_..." : "xnd_public_development_..."}
              </p>
            )}
          </div>
          <SecretInput
            id="gw-xen-sec"
            label="Secret API Key (Server Key)"
            hint={`Wajib diawali ${isProd ? "xnd_production_..." : "xnd_development_..."} dengan izin Write Invoices/QR/VA.`}
            savedHint={slot.api_key_hint}
            isSaved={slot.has_api_key}
            value={draft.api_key}
            placeholder={isProd ? "xnd_production_..." : "xnd_development_..."}
            warning={apiWarn}
            onChange={(v) => onPatchDraft({ api_key: v })}
          />
          <div className="md:col-span-2">
            <SecretInput
              id="gw-xen-wh"
              label={`Webhook Verification Token (${environment})`}
              hint="Token x-callback-token dari Xendit Dashboard → Settings → Developers → Webhooks (berbeda antara Test & Live)."
              savedHint={slot.webhook_secret_hint}
              isSaved={slot.has_webhook_secret}
              value={draft.webhook_secret}
              placeholder="Token verifikasi callback Xendit"
              onChange={(v) => onPatchDraft({ webhook_secret: v })}
            />
          </div>
        </div>
      ) : null}

      {provider === "ESPAY" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="gw-esp-comm" className="block text-xs font-semibold text-[var(--text)]">
              Merchant Code (comm_code)
            </label>
            <input
              id="gw-esp-comm"
              value={draft.merchant_id}
              onChange={(e) => onPatchDraft({ merchant_id: e.target.value })}
              placeholder="Contoh: SGWBAKERY"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
            <p className="text-[11px] text-[var(--text-muted)]">Merchant Code dari portal Espay.</p>
          </div>
          <SecretInput
            id="gw-esp-api"
            label="API Key"
            hint="API Key Espay untuk Payment Kit & Merchant Info."
            savedHint={slot.api_key_hint}
            isSaved={slot.has_api_key}
            value={draft.api_key}
            placeholder="API Key Espay"
            onChange={(v) => onPatchDraft({ api_key: v })}
          />
          <SecretInput
            id="gw-esp-sig"
            label="Signature Key (SHA-256)"
            hint="Digunakan untuk hash SHA-256 SendInvoice, Inquiry, & Payment Report."
            savedHint={slot.signature_key_hint}
            isSaved={slot.has_signature_key}
            value={draft.signature_key}
            placeholder="Signature Key Espay"
            onChange={(v) => onPatchDraft({ signature_key: v })}
          />
          <SecretInput
            id="gw-esp-pw"
            label="Callback Password"
            hint="Password merchant dari Espay untuk memvalidasi Inquiry & Payment Notification."
            savedHint={slot.callback_password_hint}
            isSaved={slot.has_callback_password}
            value={draft.callback_password}
            placeholder="Password callback Espay"
            onChange={(v) => onPatchDraft({ callback_password: v })}
          />
        </div>
      ) : null}

      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3.5 py-2.5">
        <div>
          <p className="text-xs font-semibold text-[var(--text)]">Aktifkan Slot {PROVIDER_META[provider].name} ({environment})</p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Centang &quot;Jadikan Gateway Utama&quot; di bawah untuk mengarahkan transaksi baru ke slot ini.
          </p>
        </div>
        <input
          type="checkbox"
          checked={draft.is_enabled}
          onChange={(e) => onPatchDraft({ is_enabled: e.target.checked, ...(e.target.checked ? {} : { set_as_primary: false }) })}
          className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
        />
      </label>

      {draft.is_enabled ? (
        <label className="flex cursor-pointer items-center gap-2.5 px-1 text-xs font-semibold text-[var(--text)]">
          <input
            type="checkbox"
            checked={draft.set_as_primary}
            onChange={(e) => onPatchDraft({ set_as_primary: e.target.checked })}
            className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
          />
          Jadikan {PROVIDER_META[provider].name} ({environment}) sebagai Gateway Otomatis Utama
        </label>
      ) : null}
    </SurfaceCard>
  );
}
