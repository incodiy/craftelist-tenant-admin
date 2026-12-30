"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton, Calendar, CraftDateInput, CraftSelect, ErrorState, StatusBadge, SurfaceCard, Truck,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { updateOrderDelivery, type OrderRecord } from "@/lib/f5-api";
import { listPosCouriers } from "@/lib/pos-api";
import { COURIER_KIND_LABELS } from "@/features/pos/pos-utils";
import { DELIVERY_STATUS_FULL_LABELS, formatOrderDateTime } from "./orderColumns";

type DeliveryStatus = "NOT_REQUIRED" | "PENDING_DISPATCH" | "OUT_FOR_DELIVERY" | "DELIVERED";

function toWaDriverHref(phone: string, orderNo: string): string | null {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 8) return null;
  const norm = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${norm}?text=${encodeURIComponent(`Halo, terkait pengiriman pesanan ${orderNo}.`)}`;
}

export function OrderDeliveryCard({
  auth,
  order,
  timeZone,
  canEdit,
  onUpdated,
}: {
  auth: TenantAuthOptions;
  order: OrderRecord;
  timeZone?: string;
  canEdit: boolean;
  onUpdated: () => Promise<void>;
}) {
  const [courierId, setCourierId] = useState(order.courier_id ?? "");
  const [driverName, setDriverName] = useState(order.delivery_driver_name ?? "");
  const [driverPhone, setDriverPhone] = useState(order.delivery_driver_phone ?? "");
  const [trackingRef, setTrackingRef] = useState(order.delivery_tracking_ref ?? "");
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>(
    (order.delivery_status as DeliveryStatus) ?? "NOT_REQUIRED",
  );
  const [startDate, setStartDate] = useState(order.production_start_date ?? "");
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (editing) return;
    setCourierId(order.courier_id ?? "");
    setDriverName(order.delivery_driver_name ?? "");
    setDriverPhone(order.delivery_driver_phone ?? "");
    setTrackingRef(order.delivery_tracking_ref ?? "");
    setDeliveryStatus((order.delivery_status as DeliveryStatus) ?? "NOT_REQUIRED");
    setStartDate(order.production_start_date ?? "");
  }, [order, editing]);

  const couriersQ = useQuery({
    queryKey: ["pos-couriers", auth.tenantId, order.outlet_id],
    queryFn: () => listPosCouriers(auth, order.outlet_id),
    enabled: editing && Boolean(auth.token && auth.tenantId),
    staleTime: 60_000,
  });

  const saveMut = useMutation({
    mutationFn: () =>
      updateOrderDelivery(auth, order.id, {
        courier_id: courierId || undefined,
        clear_courier: !courierId && Boolean(order.courier_id),
        delivery_driver_name: driverName.trim() || undefined,
        delivery_driver_phone: driverPhone.trim() || undefined,
        delivery_tracking_ref: trackingRef.trim() || undefined,
        delivery_status: deliveryStatus,
        production_start_date: startDate || undefined,
        clear_production_start_date: !startDate && Boolean(order.production_start_date),
      }),
    onSuccess: async () => {
      setFeedback({ kind: "success", text: "Jadwal produksi & pengiriman berhasil diperbarui." });
      setEditing(false);
      await onUpdated();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memperbarui pengiriman." });
    },
  });

  const showSection =
    order.order_type === "PRE_ORDER" ||
    order.fulfillment_type === "DELIVERY" ||
    Boolean(order.production_start_date || order.serving_at || order.courier_id);
  if (!showSection) return null;

  const dStatusTone =
    order.delivery_status === "DELIVERED" ? "success"
      : order.delivery_status === "OUT_FOR_DELIVERY" ? "info"
        : order.delivery_status === "PENDING_DISPATCH" ? "warning"
          : "neutral";
  const waDriver = order.delivery_driver_phone ? toWaDriverHref(order.delivery_driver_phone, order.order_no) : null;

  return (
    <SurfaceCard className="space-y-3 p-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {order.fulfillment_type === "DELIVERY" ? <Truck className="h-4 w-4 text-[var(--primary)]" /> : <Calendar className="h-4 w-4 text-[var(--primary)]" />}
          <h2 className="text-sm font-bold text-[var(--text)]">Jadwal Produksi PO &amp; Pengiriman Kurir</h2>
          {order.fulfillment_type === "DELIVERY" ? (
            <StatusBadge label={DELIVERY_STATUS_FULL_LABELS[order.delivery_status] ?? order.delivery_status} tone={dStatusTone} dot />
          ) : null}
        </div>
        {canEdit && !editing ? (
          <ActionButton type="button" variant="secondary" onClick={() => setEditing(true)}>Ubah Jadwal / Kurir</ActionButton>
        ) : null}
      </div>

      {feedback ? (
        <div className={`rounded-xl border px-3 py-2 text-xs font-medium ${feedback.kind === "success" ? "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]" : "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"}`}>
          {feedback.text}
        </div>
      ) : null}

      {!editing ? (
        <div className="space-y-2.5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><span className="block text-[var(--text-muted)]">Start Produksi</span><span className="font-mono font-semibold text-[var(--text)]">{order.production_start_date ?? "—"}</span></div>
            <div><span className="block text-[var(--text-muted)]">Target Saji (Serving)</span><span className="font-mono font-semibold text-[var(--text)]">{order.serving_at ? formatOrderDateTime(order.serving_at, timeZone) : order.pickup_date ?? "—"}</span></div>
            <div><span className="block text-[var(--text-muted)]">Kurir</span><span className="font-semibold text-[var(--text)]">{order.courier_name ?? "—"}{order.courier_kind ? ` (${COURIER_KIND_LABELS[order.courier_kind] ?? order.courier_kind})` : ""}</span></div>
            <div><span className="block text-[var(--text-muted)]">Driver / No. Resi</span><span className="font-mono text-[var(--text)]">{[order.delivery_driver_name, order.delivery_driver_phone, order.delivery_tracking_ref].filter(Boolean).join(" · ") || "—"}</span></div>
          </div>
          {waDriver || order.delivery_tracking_ref ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {order.delivery_tracking_ref ? (
                <button type="button" onClick={() => { void navigator.clipboard?.writeText(order.delivery_tracking_ref!); setCopied(true); setTimeout(() => setCopied(false), 1800); }} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--primary)]">
                  {copied ? "Resi Tersalin ✓" : "Salin Resi"}
                </button>
              ) : null}
              {waDriver ? (
                <a href={waDriver} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-[var(--success)]/40 bg-[var(--success-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--success-fg)] hover:opacity-90">
                  Hubungi Driver (WA) →
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); saveMut.mutate(); }} className="space-y-3">
          {couriersQ.isError ? <ErrorState message="Gagal memuat daftar kurir terdaftar." onRetry={() => void couriersQ.refetch()} /> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">Start Date Produksi</label>
              <CraftDateInput ariaLabel="Start Date Produksi" value={startDate} allowClear onChange={setStartDate} />
            </div>
            {order.fulfillment_type === "DELIVERY" ? (
              <>
                <CraftSelect label="Status Pengiriman" value={deliveryStatus} onChange={(v) => setDeliveryStatus(v as DeliveryStatus)}
                  options={[{ value: "PENDING_DISPATCH", label: "Menunggu Kurir" }, { value: "OUT_FOR_DELIVERY", label: "Dalam Pengiriman" }, { value: "DELIVERED", label: "Terkirim" }]} />
                <CraftSelect label="Kurir Terdaftar" value={courierId} onChange={setCourierId}
                  options={[{ value: "", label: "Belum ditetapkan" }, ...(couriersQ.data?.data ?? []).map((c) => ({ value: c.id, label: `${c.name} (${COURIER_KIND_LABELS[c.courier_kind] ?? c.courier_kind})` }))]} />
                <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]"><span>Nama Driver</span><input value={driverName} onChange={(e) => setDriverName(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]" /></label>
                <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]"><span>No. HP Driver</span><input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--text)]" /></label>
                <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]"><span>No. Resi / Kode Booking</span><input value={trackingRef} onChange={(e) => setTrackingRef(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--text)]" /></label>
              </>
            ) : null}
          </div>
          <div className="flex gap-2">
            <ActionButton type="submit" disabled={saveMut.isPending}>{saveMut.isPending ? "Menyimpan..." : "Simpan Perubahan"}</ActionButton>
            <ActionButton type="button" variant="secondary" onClick={() => setEditing(false)}>Batal</ActionButton>
          </div>
        </form>
      )}
    </SurfaceCard>
  );
}
