"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  DetailDrawer,
  ExternalLink,
  Globe,
  Info,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  PROVIDER_LIST,
  PROVIDER_META,
  type GatewayEnvId,
  type GatewayOverviewDto,
  type GatewayProviderId,
  type GatewaySlotDto,
  type SlotDraftState,
} from "./types";

interface GatewayProviderSectionProps {
  overview: GatewayOverviewDto;
  selectedProvider: GatewayProviderId;
  selectedEnv: GatewayEnvId;
  slot: GatewaySlotDto;
  draft: SlotDraftState;
  manualPending: boolean;
  copiedKey: string | null;
  onSelectProvider: (p: GatewayProviderId) => void;
  onSelectEnv: (e: GatewayEnvId) => void;
  onPatchDraft: (patch: Partial<SlotDraftState>) => void;
  onToggleManualTransfer: (enabled: boolean) => void;
  onCopy: (text: string, key: string) => void;
}

export function GatewayProviderSection({
  overview,
  selectedProvider,
  selectedEnv,
  slot,
  draft,
  manualPending,
  copiedKey,
  onSelectProvider,
  onSelectEnv,
  onPatchDraft,
  onToggleManualTransfer,
  onCopy,
}: GatewayProviderSectionProps) {
  const [compareOpen, setCompareOpen] = useState(false);
  const manual = overview.manual_transfer;
  const provSlots = (p: GatewayProviderId) => overview.slots.filter((s) => s.provider === p);
  const pairCompare = provSlots(selectedProvider);

  return (
    <SurfaceCard className="space-y-5">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
            1. Penyedia Gateway, Environment &amp; Base URL
          </h2>
          <span className="text-[11px] text-[var(--text-muted)]">
            6 slot terpisah (Midtrans / Xendit / Espay × Sandbox / Production)
          </span>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Kredensial, kanal aktif, dan tarif biaya tersimpan terpisah per provider &amp; environment tanpa saling menimpa.
        </p>
      </div>

      {/* 3 Provider Cards */}
      <div className="grid gap-3 md:grid-cols-3">
        {PROVIDER_LIST.map((p) => {
          const meta = PROVIDER_META[p];
          const active = p === selectedProvider;
          const configuredCount = provSlots(p).filter((s) => s.is_configured).length;
          const isPrimary = provSlots(p).some((s) => s.is_active_primary && s.is_enabled);
          return (
            <button
              key={p}
              type="button"
              onClick={() => onSelectProvider(p)}
              className={`group relative flex cursor-pointer flex-col gap-2 rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-[var(--primary)] bg-[var(--primary)]/8 ring-1 ring-[var(--primary)]/40"
                  : "border-[var(--border)] bg-[var(--surface-elevated)]/40 hover:border-[var(--primary)]/50"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border text-xs font-extrabold ${meta.accent}`}
                  >
                    {meta.short}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[var(--text)]">{meta.name}</p>
                    <p className="text-[10px] font-medium text-[var(--text-muted)]">
                      {configuredCount}/2 slot tersimpan
                    </p>
                  </div>
                </div>
                {active ? (
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--primary-fg)]">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] leading-snug text-[var(--text-muted)]">{meta.description}</p>
              {isPrimary ? (
                <span className="w-fit rounded-full bg-[var(--success-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--success-fg)]">
                  ● Gateway Utama Aktif
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Independent Manual Transfer Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs font-bold text-[var(--text)]">
              Transfer Manual &amp; QRIS Statis (Jalur Instan Hari-1)
            </h3>
            <StatusBadge
              label={
                manual.is_enabled
                  ? `${manual.active_count}/${manual.total_count} Aktif`
                  : `Nonaktif (0/${manual.total_count})`
              }
              tone={manual.is_enabled ? "success" : "neutral"}
              dot
            />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Berdiri terpisah dari payment gateway otomatis. Mengaktifkan/menonaktifkan seluruh metode Transfer Bank &amp; QRIS Statis di Master Data.
          </p>
          {manual.methods.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {manual.methods.map((m) => (
                <span
                  key={m.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text)]"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${m.is_active ? "bg-emerald-400" : "bg-[var(--text-muted)]/50"}`}
                    aria-hidden="true"
                  />
                  {m.name}
                </span>
              ))}
            </div>
          ) : null}
          <Link
            href="/masters?tab=payment-methods"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline"
          >
            Kelola rekening &amp; gambar QRIS di Master Data
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={manual.is_enabled}
          aria-busy={manualPending}
          aria-label="Toggle Transfer Manual dan QRIS Statis"
          disabled={manualPending || manual.total_count === 0}
          onClick={() => onToggleManualTransfer(!manual.is_enabled)}
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${
            manual.is_enabled
              ? "border-emerald-500 bg-emerald-500"
              : "border-[var(--border)] bg-[var(--surface)]"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
              manual.is_enabled ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {/* Environment & Checkout Mode Segmented Controls */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-[var(--text)]">
            Mode Lingkungan (Environment)
          </span>
          <div className="grid grid-cols-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
            {(["SANDBOX", "PRODUCTION"] as GatewayEnvId[]).map((env) => {
              const active = env === selectedEnv;
              return (
                <button
                  key={env}
                  type="button"
                  onClick={() => onSelectEnv(env)}
                  className={`min-h-9 cursor-pointer rounded-lg text-xs font-bold transition ${
                    active
                      ? env === "PRODUCTION"
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "bg-amber-500 text-black shadow-sm"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {env === "SANDBOX" ? "Sandbox (Uji)" : "Production (Live)"}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-[var(--text)]">
            Mode Halaman Checkout
          </span>
          <div className="grid grid-cols-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
            {([
              { id: "HOSTED", label: "Snap / Redirect" },
              { id: "CORE_API", label: "Core API (Sendiri)" },
            ] as const).map((m) => {
              const active = draft.checkout_mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onPatchDraft({ checkout_mode: m.id })}
                  className={`min-h-9 cursor-pointer rounded-lg text-xs font-bold transition ${
                    active
                      ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {selectedEnv === "PRODUCTION" ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-bold text-amber-300">Mode Production Aktif — Dana Asli</p>
            <p className="text-[11px] opacity-90">
              Transaksi memakai endpoint live {PROVIDER_META[selectedProvider].name}. Pastikan kredensial Production terisi benar, lolos Tes Koneksi, dan Callback URL terdaftar.
            </p>
          </div>
        </div>
      ) : null}

      {draft.checkout_mode === "HOSTED" && draft.fee_bearer === "CUSTOMER" ? (
        <div className="flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-[11px] text-sky-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          <span>
            Mode Hosted / Snap dengan biaya dibebankan ke pelanggan memakai aturan tarif <strong className="text-sky-100">Hosted Checkout</strong> sebagai estimasi di muka. Gunakan mode Core API untuk tarif presisi per kanal (QRIS vs VA).
          </span>
        </div>
      ) : null}

      {/* Official Allowlisted Base URLs */}
      <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text)]">
            <Globe className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
            Base URL Aktif Backend ({PROVIDER_META[selectedProvider].name} — {selectedEnv})
          </div>
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="cursor-pointer text-[11px] font-semibold text-[var(--primary)] hover:underline"
          >
            Bandingkan URL Sandbox vs Production
          </button>
        </div>
        <div className="space-y-2">
          {slot.endpoints.map((ep) => {
            const key = `ep-${ep.label}`;
            return (
              <div
                key={ep.label}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    {ep.label}
                  </p>
                  <p className="truncate font-mono text-xs text-[var(--text)]">{ep.url}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Salin ${ep.label}`}
                  onClick={() => onCopy(ep.url, key)}
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
                >
                  {copiedKey === key ? <Check className="h-3.5 w-3.5 text-[var(--success-fg)]" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <DetailDrawer
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        variant="modal"
        maxWidthClass="max-w-2xl"
        title={`Perbandingan URL ${PROVIDER_META[selectedProvider].name}`}
        subtitle="Seluruh host outbound di-allowlist di backend (anti-SSRF)."
      >
        <div className="grid gap-4 md:grid-cols-2">
          {pairCompare.map((s) => (
            <div key={s.environment} className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3.5">
              <StatusBadge
                label={s.environment === "PRODUCTION" ? "PRODUCTION (LIVE)" : "SANDBOX (UJI)"}
                tone={s.environment === "PRODUCTION" ? "success" : "warning"}
                dot
              />
              {s.endpoints.map((ep) => (
                <div key={ep.label} className="space-y-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5">
                  <p className="text-[10px] font-semibold text-[var(--text-muted)]">{ep.label}</p>
                  <p className="break-all font-mono text-[11px] text-[var(--text)]">{ep.url}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
      </DetailDrawer>
    </SurfaceCard>
  );
}
