"use client";

import { useState } from "react";
import { ActionButton, CraftSelect, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  pickRecommendedPoEvent,
  sendOrderNotification,
  type OrderNotificationResult,
} from "@/lib/f6c-api";

const PO_EVENT_LABELS: Record<string, string> = {
  PO_PENDING_PAYMENT: "Menunggu Pembayaran",
  PO_AWAITING_VERIFICATION: "Menunggu Verifikasi",
  PO_CONFIRMED: "Pesanan Dikonfirmasi",
  PO_IN_PRODUCTION: "Sedang Diproduksi",
  PO_READY: "Siap Diambil",
  PO_COMPLETED: "Pesanan Selesai",
  ORDER_RECEIPT: "Struk Digital",
};

const CHANNEL_OPTIONS = [
  { value: "WHATSAPP", label: "WhatsApp", description: "Kirim pesan & tautan struk via WhatsApp" },
  { value: "EMAIL", label: "Email", description: "Kirim struk digital ke alamat email pelanggan" },
];

const NOTIF_STATUS_LABELS: Record<string, string> = {
  QUEUED: "Dalam Antrean",
  SENT: "Terkirim",
  FAILED: "Gagal",
};

function validateRecipient(channel: "WHATSAPP" | "EMAIL", value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null; // Optional: backend uses stored customer contact when blank.
  if (channel === "WHATSAPP") {
    const digits = trimmed.replace(/[\s\-()]/g, "");
    if (!/^\+?[0-9]{9,15}$/.test(digits)) {
      return "Nomor WhatsApp tidak valid. Gunakan angka saja, contoh: 081234567890.";
    }
    return null;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return "Format email tidak valid. Contoh: pelanggan@email.com.";
  }
  return null;
}

export function OrderNotifyBar({
  auth,
  orderId,
  orderStatus,
  customerPhone,
}: {
  auth: TenantAuthOptions;
  orderId: string;
  orderStatus: string;
  customerPhone?: string | null;
}) {
  const [channel, setChannel] = useState<"WHATSAPP" | "EMAIL">("WHATSAPP");
  const [recipient, setRecipient] = useState(customerPhone ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<OrderNotificationResult | null>(null);

  const eventCode = pickRecommendedPoEvent(orderStatus);
  const eventLabel = PO_EVENT_LABELS[eventCode] ?? "Pembaruan Status Pesanan";

  async function handleSend() {
    const validationErr = validateRecipient(channel, recipient);
    if (validationErr) {
      setErr(validationErr);
      setResult(null);
      return;
    }
    setBusy(true);
    setErr(null);
    setResult(null);
    try {
      const res = await sendOrderNotification(auth, orderId, {
        channel,
        event_type: eventCode,
        recipient: recipient.trim() || undefined,
      });
      setResult(res.data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengantrekan notifikasi pesanan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SurfaceCard className="space-y-3 p-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Kirim Struk Digital &amp; Info Status</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Pesan otomatis menyesuaikan status pesanan saat ini. Data kontak pelanggan tetap disamarkan demi privasi.
          </p>
        </div>
        <StatusBadge label={eventLabel} tone="info" dot />
      </div>

      <div className="flex flex-wrap items-end gap-2.5 text-xs">
        <CraftSelect
          id="order-notify-channel"
          value={channel}
          placement="top"
          onChange={(val) => {
            const next = val as "WHATSAPP" | "EMAIL";
            setChannel(next);
            setRecipient((prev) =>
              next === "WHATSAPP" ? prev.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "") : prev,
            );
            setErr(null);
          }}
          className="w-44"
          options={CHANNEL_OPTIONS}
        />
        <input
          type={channel === "WHATSAPP" ? "tel" : "email"}
          inputMode={channel === "WHATSAPP" ? "numeric" : "email"}
          aria-label={channel === "WHATSAPP" ? "Nomor WhatsApp pelanggan" : "Email pelanggan"}
          placeholder={channel === "WHATSAPP" ? "Nomor WA (contoh: 081234567890)" : "Alamat email pelanggan"}
          value={recipient}
          onChange={(e) => {
            const raw = e.target.value;
            const next =
              channel === "WHATSAPP"
                ? raw.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "").slice(0, 16)
                : raw;
            setRecipient(next);
            if (err) setErr(null);
          }}
          className={`min-h-10 min-w-[220px] flex-1 rounded-xl border bg-[var(--surface)] px-3.5 text-sm ${
            err ? "border-[var(--danger)]" : "border-[var(--border)]"
          }`}
        />
        <ActionButton type="button" disabled={busy} onClick={() => void handleSend()} className="min-h-10">
          {busy ? "Memproses..." : "Kirim Pesan"}
        </ActionButton>
      </div>

      {err ? <p className="text-xs font-medium text-[var(--danger-fg)]">{err}</p> : null}
      {result ? (
        <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={NOTIF_STATUS_LABELS[result.status] ?? "Diproses"}
              tone={result.status === "FAILED" ? "danger" : "success"}
              dot
            />
            <span className="text-[var(--text-muted)]">
              Tujuan: <span className="font-mono font-semibold text-[var(--text)]">{result.recipient_masked}</span>
            </span>
          </div>
          <p className="text-[var(--text-muted)]">{result.message_preview}</p>
          {result.whatsapp_share_url ? (
            <a
              href={result.whatsapp_share_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block font-semibold text-[var(--success-fg)] underline"
            >
              Buka Tautan WhatsApp →
            </a>
          ) : null}
        </div>
      ) : null}
    </SurfaceCard>
  );
}
