"use client";

import { useState } from "react";
import { ActionButton, SurfaceCard } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  pickRecommendedPoEvent,
  sendOrderNotification,
  type OrderNotificationResult,
} from "@/lib/f6c-api";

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

  async function handleSend() {
    setBusy(true);
    setErr(null);
    setResult(null);
    try {
      const eventType = pickRecommendedPoEvent(orderStatus);
      const res = await sendOrderNotification(auth, orderId, {
        channel,
        event_type: eventType,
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
          <h2 className="text-sm font-bold">Kirim Struk Digital &amp; Status PO (PRD-F-16)</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Event otomatis sesuai status ({pickRecommendedPoEvent(orderStatus)}) dengan PII masking.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          aria-label="Kanal Notifikasi Pesanan"
          value={channel}
          onChange={(e) => setChannel(e.target.value as "WHATSAPP" | "EMAIL")}
          className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3"
        >
          <option value="WHATSAPP">WhatsApp (wa.me)</option>
          <option value="EMAIL">Email</option>
        </select>
        <input
          type="text"
          placeholder={channel === "WHATSAPP" ? "Nomor WA (mis. 0812...)" : "Email pelanggan"}
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
          className="min-h-9 min-w-[200px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3"
        />
        <ActionButton type="button" disabled={busy} onClick={() => void handleSend()}>
          {busy ? "Memproses..." : "Kirim / Antrekan"}
        </ActionButton>
      </div>

      {err ? <p className="text-xs text-rose-600">{err}</p> : null}
      {result ? (
        <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs">
          <p>
            <strong>Diantrekan ({result.status})</strong> ke{" "}
            <span className="font-mono">{result.recipient_masked}</span>
          </p>
          <p className="text-[var(--text-muted)]">{result.message_preview}</p>
          {result.whatsapp_share_url ? (
            <a
              href={result.whatsapp_share_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block font-semibold text-emerald-700 underline"
            >
              Buka Tautan WhatsApp (wa.me) →
            </a>
          ) : null}
        </div>
      ) : null}
    </SurfaceCard>
  );
}
