"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import {
  Clock,
  ConfirmDialog,
  Copy,
  DetailDrawer,
  ErrorState,
  ExternalLink,
  MapPin,
  Pencil,
  Power,
  QrCode,
  RotateCcw,
  SkeletonBlock,
  StatusBadge,
  Store,
  Users,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { formatIndoDateShort } from "@/lib/date-utils";
import { getOutletDetail, rotateOutletQr, updateOutletStatus } from "@/lib/outlets-api";
import {
  buildGoogleMapsUrl,
  DAYS_OF_WEEK,
  formatCoords,
  parseOperatingHours,
} from "./outlets-utils";

export function OutletDetailDrawer({
  outletId,
  auth,
  canManage,
  onClose,
  onFeedback,
}: {
  outletId: string | null;
  auth: TenantAuthOptions;
  canManage: boolean;
  onClose: () => void;
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}) {
  const qc = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);

  const detailQ = useQuery({
    queryKey: ["tenant", "outlet-detail", auth.tenantId, outletId],
    queryFn: () => getOutletDetail(auth, outletId!),
    enabled: Boolean(outletId && auth.token && auth.tenantId),
  });

  const toggleMut = useMutation({
    mutationFn: () => {
      const o = detailQ.data?.data;
      if (!o) throw new Error("Data outlet belum siap.");
      return updateOutletStatus(auth, o.id, { is_open: !o.is_open });
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "outlets"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "outlet-detail"] });
      onFeedback({
        kind: "success",
        text: `Outlet ${res.data.name} kini ${res.data.is_open ? "BUKA" : "TUTUP"}.`,
      });
    },
    onError: (err) => {
      onFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengubah status outlet.",
      });
    },
  });

  const rotateMut = useMutation({
    mutationFn: () => rotateOutletQr(auth, outletId!),
    onSuccess: (res) => {
      setConfirmRotate(false);
      void qc.invalidateQueries({ queryKey: ["tenant", "outlets"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "outlet-detail"] });
      onFeedback({
        kind: "success",
        text: `Token QR untuk ${res.data.name} berhasil diputar.`,
      });
    },
    onError: (err) => {
      setConfirmRotate(false);
      onFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memutar token QR.",
      });
    },
  });

  const d = detailQ.data?.data;
  const coords = d ? formatCoords(d.latitude, d.longitude) : null;
  const mapsUrl = d ? buildGoogleMapsUrl(d.latitude, d.longitude) : null;
  const parsedHours = d?.operating_hours_json ? parseOperatingHours(d.operating_hours_json) : null;

  return (
    <>
      <DetailDrawer
        open={Boolean(outletId)}
        onClose={onClose}
        title={d ? d.name : "Detail Outlet"}
        subtitle={d ? `${d.code} · ${[d.district, d.city].filter(Boolean).join(", ") || "Wilayah belum diatur"}` : undefined}
        badge={
          d ? (
            <StatusBadge
              label={d.is_open ? "Buka" : "Tutup"}
              tone={d.is_open ? "success" : "warning"}
              dot
            />
          ) : undefined
        }
        footer={
          d ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {canManage ? (
                <>
                  <button
                    type="button"
                    disabled={toggleMut.isPending}
                    onClick={() => toggleMut.mutate()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 disabled:opacity-50"
                  >
                    <Power className="h-3.5 w-3.5" aria-hidden="true" />
                    {d.is_open ? "Tutup Outlet" : "Buka Outlet"}
                  </button>
                  <Link
                    href={`/outlets/${d.id}/edit`}
                    onClick={onClose}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] transition hover:brightness-110"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit Outlet
                  </Link>
                </>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
              >
                Tutup
              </button>
            </div>
          ) : undefined
        }
      >
        {detailQ.isLoading ? <SkeletonBlock className="h-64 w-full rounded-xl" /> : null}
        {detailQ.isError ? (
          <ErrorState message={detailQ.error.message} onRetry={() => void detailQ.refetch()} />
        ) : null}
        {d ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                  Lokasi &amp; GPS
                </div>
                <p className="text-xs text-[var(--text)]">{d.address || "Alamat belum diisi."}</p>
                {d.whatsapp_number ? (
                  <p className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    WA Cabang: {d.whatsapp_number}
                  </p>
                ) : null}
                <p className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                  {coords ? coords : "Koordinat GPS belum diatur"}
                </p>
                {mapsUrl ? (
                  <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline">
                    Buka di Google Maps <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : null}
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text)]">
                    <QrCode className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                    Token QR Outlet
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(d.qr_token).then(() => {
                          setCopied(true);
                          window.setTimeout(() => setCopied(false), 1800);
                        });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      {copied ? "Disalin" : "Salin"}
                    </button>
                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => setConfirmRotate(true)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--warning-fg)] hover:underline"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Putar
                      </button>
                    ) : null}
                  </div>
                </div>
                <p className="break-all rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text)]">
                  {d.qr_token}
                </p>
                <StatusBadge
                  label={d.directory_opt_in ? "Tampil di Direktori Publik (Ruang B)" : "Privat — Hanya Storefront Brand (Ruang A)"}
                  tone={d.directory_opt_in ? "info" : "neutral"}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                { label: "Gudang", value: d.warehouse_count, href: "/masters" },
                { label: "Staf Ditugaskan", value: d.staff_count, href: "/settings/staff" },
                { label: "Zona Kirim", value: d.delivery_zone_count, href: "/masters" },
                { label: "Lot Stok Aktif", value: d.lot_count, href: "/inventory?tab=lots" },
                { label: "Total Order", value: d.order_count, href: "/orders" },
                { label: "Order Aktif", value: d.active_order_count, href: "/orders" },
                { label: "Shift OPEN", value: d.open_shift_count, href: "/pos/shifts" },
                { label: "Batch Produksi", value: d.batch_count, href: "/production" },
              ].map((stat) => (
                <Link
                  key={stat.label}
                  href={stat.href}
                  onClick={onClose}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 transition hover:border-[var(--primary)]/50"
                >
                  <p className="text-[11px] text-[var(--text-muted)]">{stat.label}</p>
                  <p className="font-mono text-base font-bold tabular-nums text-[var(--text)]">
                    {stat.value}
                  </p>
                </Link>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[var(--text)]">
                  <Store className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                  Aturan Pre-Order &amp; Produksi
                </div>
                <p className="text-[var(--text-muted)]">
                  Gudang Sumber:{" "}
                  <strong className="text-[var(--text)]">
                    {d.production_source_warehouse_name || "Otomatis (Default)"}
                  </strong>
                </p>
                <p className="font-mono tabular-nums text-[var(--text-muted)]">
                  Kuota Harian:{" "}
                  <strong className="text-[var(--text)]">
                    {d.po_quota_unlimited
                      ? "∞ Tanpa Batas"
                      : d.daily_po_quota > 0
                        ? `${d.daily_po_quota} unit`
                        : "0 unit (Penuh / Tutup)"}
                  </strong>
                </p>
                <p className="font-mono tabular-nums text-[var(--text-muted)]">
                  Cut-Off:{" "}
                  <strong className="text-[var(--text)]">{d.po_cutoff_time || "—"}</strong> · TTL:{" "}
                  <strong className="text-[var(--text)]">{d.po_reservation_ttl_minutes} mnt</strong>
                </p>
                <p className="text-[var(--text-muted)]">
                  Validasi Ketat Bahan PO:{" "}
                  <strong className="text-[var(--text)]">
                    {d.strict_po_material_check ? "Aktif" : "Nonaktif"}
                  </strong>
                </p>
              </div>

              <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[var(--text)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                  Jam Operasional
                </div>
                {parsedHours ? (
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                    {DAYS_OF_WEEK.map(({ key, short }) => (
                      <div key={key} className="flex justify-between gap-2">
                        <span className="text-[var(--text-muted)]">{short}</span>
                        <span className="font-mono tabular-nums text-[var(--text)]">
                          {parsedHours[key].enabled ? `${parsedHours[key].open}–${parsedHours[key].close}` : "Tutup"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[var(--text-muted)]">Jam operasional belum diatur.</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" aria-hidden="true" />
                Dibuat: {formatIndoDateShort(d.created_at)} · Diperbarui: {formatIndoDateShort(d.updated_at)}
              </span>
            </div>
          </div>
        ) : null}
      </DetailDrawer>

      <ConfirmDialog
        open={confirmRotate}
        title="Putar Token QR Outlet?"
        description="Token QR lama akan langsung tidak berlaku. Cetak ulang kode QR fisik setelah rotasi."
        confirmLabel={rotateMut.isPending ? "Memutar..." : "Ya, Putar Token"}
        onCancel={() => setConfirmRotate(false)}
        onConfirm={() => rotateMut.mutate()}
      />
    </>
  );
}
