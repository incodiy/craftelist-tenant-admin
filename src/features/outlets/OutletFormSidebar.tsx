"use client";

import Link from "next/link";
import {
  ActionButton,
  Copy,
  ExternalLink,
  MapPin,
  QrCode,
  ShieldCheck,
  StatusBadge,
  Store,
} from "@craftelist/ui/primitives";
import type { OutletDto, OutletSubscriptionQuota } from "@/lib/outlets-api";
import {
  buildGoogleMapsUrl,
  formatCoords,
  getOutletQuotaLabel,
  type OutletFormValues,
} from "./outlets-utils";

export function OutletFormSidebar({
  mode,
  values,
  existing,
  quota,
  submitting,
  canSubmit,
  onCancel,
  onCopyQr,
  qrCopied,
}: {
  mode: "create" | "edit";
  values: OutletFormValues;
  existing?: OutletDto | null;
  quota?: OutletSubscriptionQuota | null;
  submitting: boolean;
  canSubmit: boolean;
  onCancel: () => void;
  onCopyQr?: () => void;
  qrCopied?: boolean;
}) {
  const coords = formatCoords(values.latitude, values.longitude);
  const mapsUrl = buildGoogleMapsUrl(values.latitude, values.longitude);
  const quotaReached =
    mode === "create" &&
    quota !== null &&
    quota !== undefined &&
    quota.max_outlets > 0 &&
    quota.max_outlets < 999 &&
    quota.active_outlets >= quota.max_outlets;

  return (
    <aside className="space-y-4 lg:sticky lg:top-[76px] lg:self-start">
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Cabang</h2>
          </div>
          <StatusBadge
            label={existing ? (existing.is_open ? "Buka" : "Tutup") : "Draf Baru"}
            tone={existing ? (existing.is_open ? "success" : "warning") : "neutral"}
            dot
          />
        </div>

        <dl className="space-y-2.5 text-xs">
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--text-muted)]">Kode</dt>
            <dd className="font-mono font-bold text-[var(--primary)]">
              {values.code.trim() || "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--text-muted)]">Nama</dt>
            <dd className="max-w-[180px] truncate text-right font-semibold text-[var(--text)]">
              {values.name.trim() || "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--text-muted)]">Wilayah</dt>
            <dd className="text-right text-[var(--text)]">
              {[values.district.trim(), values.city.trim()].filter(Boolean).join(", ") || "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--text-muted)]">Koordinat GPS</dt>
            <dd className="text-right font-mono tabular-nums text-[var(--text)]">
              {coords ? coords : <span className="text-[var(--text-muted)]">Belum diatur</span>}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--text-muted)]">Kuota PO Harian</dt>
            <dd className="font-mono tabular-nums text-[var(--text)]">
              {values.po_quota_unlimited
                ? "∞ Tanpa Batas"
                : Number(values.daily_po_quota || 0) > 0
                  ? `${values.daily_po_quota} unit`
                  : "0 unit (Ditutup)"}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--text-muted)]">Cut-Off / TTL</dt>
            <dd className="font-mono tabular-nums text-[var(--text)]">
              {values.po_cutoff_time || "—"} · {values.po_reservation_ttl_minutes || "45"} mnt
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--text-muted)]">Direktori Publik</dt>
            <dd>
              <StatusBadge
                label={values.directory_opt_in ? "Tampil (Ruang B)" : "Privat (Ruang A)"}
                tone={values.directory_opt_in ? "info" : "neutral"}
              />
            </dd>
          </div>
        </dl>

        {mapsUrl ? (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 py-2 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            Pratinjau di Google Maps
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        ) : null}

        {existing ? (
          <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                Token QR Publik
              </span>
              {onCopyQr ? (
                <button
                  type="button"
                  onClick={onCopyQr}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline"
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  {qrCopied ? "Disalin" : "Salin"}
                </button>
              ) : null}
            </div>
            <p className="break-all font-mono text-[11px] text-[var(--text)]">
              {existing.qr_token}
            </p>
          </div>
        ) : null}

        {quota ? (
          <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Kuota Paket {quota.plan_name}
              </span>
              <span className="font-mono font-bold tabular-nums text-[var(--text)]">
                {getOutletQuotaLabel(quota.active_outlets, quota.max_outlets)}
              </span>
            </div>
            {quotaReached ? (
              <p className="text-[11px] font-medium text-[var(--danger-fg)]">
                Kuota outlet paket Anda telah penuh.{" "}
                <Link href="/settings/billing" className="underline">
                  Kelola Langganan
                </Link>
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-2 pt-1">
          <ActionButton
            type="submit"
            disabled={submitting || !canSubmit || quotaReached}
            className="min-h-10 w-full"
          >
            {submitting
              ? "Menyimpan..."
              : mode === "create"
                ? "Simpan Outlet Baru"
                : "Simpan Perubahan"}
          </ActionButton>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
          >
            Batal
          </button>
        </div>
      </div>
    </aside>
  );
}
