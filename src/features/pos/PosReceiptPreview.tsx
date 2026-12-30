"use client";

import { useState } from "react";
import {
  ActionButton,
  DetailDrawer,
  Printer,
  Send,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { sendOrderNotification, type OrderRecord } from "@/lib/f5-api";
import {
  ORDER_STATUS_LABELS,
  formatDecimalRupiah,
  formatEtaTime,
  getTzShortLabel,
  loadReceiptPaperWidth,
  parseDecimalToScaled,
  saveReceiptPaperWidth,
  type ReceiptPaperWidth,
} from "./pos-utils";

interface PosReceiptPreviewProps {
  auth: TenantAuthOptions;
  order: OrderRecord;
  tenantName: string;
  outletName: string;
  outletAddress?: string | null;
  timezone?: string;
  paymentMethodName?: string;
  onClose: () => void;
}

export function PosReceiptPreview({
  auth,
  order,
  tenantName,
  outletName,
  outletAddress,
  timezone,
  paymentMethodName,
  onClose,
}: PosReceiptPreviewProps) {
  const [paper, setPaper] = useState<ReceiptPaperWidth>(() => loadReceiptPaperWidth());
  const [waPhone, setWaPhone] = useState(order.customer_phone ?? "");
  const [sending, setSending] = useState(false);
  const [waResult, setWaResult] = useState<{ kind: "success" | "error"; text: string; url?: string | null } | null>(null);

  const etaFormatted = formatEtaTime(order.estimated_ready_at, timezone);
  const tzLabel = getTzShortLabel(timezone);
  const hasBalance = parseDecimalToScaled(order.balance_due) > BigInt(0);

  function switchPaper(next: ReceiptPaperWidth) {
    setPaper(next);
    saveReceiptPaperWidth(next);
  }

  async function handleSendWa() {
    if (!waPhone.trim()) {
      setWaResult({ kind: "error", text: "Masukkan nomor WhatsApp pelanggan terlebih dahulu." });
      return;
    }
    setSending(true);
    setWaResult(null);
    try {
      const res = await sendOrderNotification(auth, order.id, {
        channel: "WHATSAPP",
        event_type: "DIGITAL_RECEIPT",
        recipient: waPhone.trim(),
      });
      setWaResult({
        kind: "success",
        text: `Struk dicatat untuk dikirim ke ${res.data.recipient_masked}.`,
        url: res.data.whatsapp_share_url,
      });
    } catch (err) {
      setWaResult({ kind: "error", text: err instanceof Error ? err.message : "Gagal mengirim struk." });
    } finally {
      setSending(false);
    }
  }

  return (
    <DetailDrawer
      open
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-md"
      title={`Struk ${order.order_no}`}
      subtitle="Pratinjau thermal siap cetak (58mm / 80mm) dan kirim WhatsApp."
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 text-xs print:hidden">
          <span className="font-semibold text-[var(--text-muted)]">Lebar Kertas Thermal</span>
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
            {(["58mm", "80mm"] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => switchPaper(w)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  paper === w
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`pos-receipt-print-area ${
            paper === "58mm" ? "pos-receipt-58mm max-w-[240px]" : "pos-receipt-80mm max-w-full"
          } mx-auto rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/40 p-4 font-mono text-xs text-[var(--text)]`}
        >
          <div className="text-center font-bold">{tenantName || "Craftelist Bakery"}</div>
          <div className="text-center text-[11px] text-[var(--text-muted)]">{outletName}</div>
          {outletAddress ? (
            <div className="text-center text-[10px] text-[var(--text-muted)]">{outletAddress}</div>
          ) : null}
          <div className="mt-1 text-center text-[11px] text-[var(--text-muted)]">{order.order_no}</div>
          {order.customer_name ? (
            <div className="mt-0.5 text-center text-[10px] text-[var(--text-muted)]">
              Pelanggan: {order.customer_name}
            </div>
          ) : null}
          {order.queue_label ? (
            <div className="mt-2 rounded-lg border border-[var(--primary)]/40 bg-[var(--primary)]/10 py-1.5 text-center">
              <div className="text-[10px] uppercase text-[var(--text-muted)]">Nomor Antrian</div>
              <div className="text-xl font-bold text-[var(--primary)]">#{order.queue_label}</div>
              {etaFormatted ? (
                <div className="text-[10px] text-[var(--text-muted)]">
                  Estimasi siap ±{etaFormatted} {tzLabel}
                </div>
              ) : null}
            </div>
          ) : null}
          <div className="my-2 border-t border-dashed border-[var(--border)]" />
          {(order.items ?? []).map((it) => (
            <div key={it.id} className="space-y-0.5 py-0.5">
              <div className="flex justify-between gap-2 tabular-nums">
                <span className="truncate">{it.name_snapshot} x{Number(it.qty)}</span>
                <span>{formatDecimalRupiah(it.line_total)}</span>
              </div>
              {(it.modifiers ?? []).map((m) => (
                <div key={m.id} className="flex justify-between pl-2 text-[10px] text-[var(--text-muted)] tabular-nums">
                  <span>+ {m.modifier_name}</span>
                  <span>{parseDecimalToScaled(m.price_delta) > BigInt(0) ? formatDecimalRupiah(m.price_delta) : "Gratis"}</span>
                </div>
              ))}
            </div>
          ))}
          <div className="my-2 border-t border-dashed border-[var(--border)]" />
          <div className="flex justify-between tabular-nums">
            <span>SUBTOTAL</span>
            <span>{formatDecimalRupiah(order.subtotal_amount)}</span>
          </div>
          {parseDecimalToScaled(order.discount_amount) > BigInt(0) ? (
            <div className="flex justify-between text-[var(--success-fg)] tabular-nums">
              <span>DISKON</span>
              <span>-{formatDecimalRupiah(order.discount_amount)}</span>
            </div>
          ) : null}
          {parseDecimalToScaled(order.delivery_fee_amount) > BigInt(0) ? (
            <div className="flex justify-between tabular-nums">
              <span>ONGKIR</span>
              <span>{formatDecimalRupiah(order.delivery_fee_amount)}</span>
            </div>
          ) : null}
          {parseDecimalToScaled(order.service_charge_amount) > BigInt(0) ? (
            <div className="flex justify-between tabular-nums">
              <span>SERVICE</span>
              <span>{formatDecimalRupiah(order.service_charge_amount)}</span>
            </div>
          ) : null}
          {parseDecimalToScaled(order.tax_amount) > BigInt(0) ? (
            <div className="flex justify-between tabular-nums">
              <span>PAJAK</span>
              <span>{formatDecimalRupiah(order.tax_amount)}</span>
            </div>
          ) : null}
          <div className="my-2 border-t border-dashed border-[var(--border)]" />
          <div className="flex justify-between font-bold tabular-nums">
            <span>TOTAL</span>
            <span>{formatDecimalRupiah(order.total_amount)}</span>
          </div>
          <div className="flex justify-between tabular-nums">
            <span>DIBAYAR{paymentMethodName ? ` (${paymentMethodName})` : ""}</span>
            <span>{formatDecimalRupiah(order.paid_amount)}</span>
          </div>
          {hasBalance ? (
            <div className="flex justify-between font-bold text-[var(--danger-fg)] tabular-nums">
              <span>SISA TAGIHAN</span>
              <span>{formatDecimalRupiah(order.balance_due)}</span>
            </div>
          ) : null}
          <div className="mt-2 text-center text-[10px] text-[var(--text-muted)]">
            Status: {ORDER_STATUS_LABELS[order.status] ?? order.status}
          </div>
          <div className="mt-1 text-center text-[10px] text-[var(--text-muted)]">
            Terima kasih telah berbelanja!
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 print:hidden">
          <div className="text-[11px] font-semibold text-[var(--text)]">Kirim Struk Digital (WhatsApp)</div>
          <div className="flex gap-2">
            <input
              type="tel"
              placeholder="62812xxxxxxx"
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              className="min-h-9 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs"
            />
            <ActionButton
              type="button"
              variant="secondary"
              disabled={sending}
              onClick={() => void handleSendWa()}
              className="min-h-9 px-3 text-xs"
            >
              <Send className="mr-1 h-3.5 w-3.5" /> {sending ? "..." : "Kirim"}
            </ActionButton>
          </div>
          {waResult ? (
            <div className={`text-[11px] ${waResult.kind === "success" ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}`}>
              {waResult.text}{" "}
              {waResult.url ? (
                <a href={waResult.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                  Buka WhatsApp →
                </a>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex gap-2 print:hidden">
          <ActionButton type="button" onClick={() => window.print()} className="flex-1">
            <Printer className="mr-1.5 h-4 w-4" /> Cetak Struk ({paper})
          </ActionButton>
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
        </div>
      </div>
    </DetailDrawer>
  );
}
