"use client";

import Link from "next/link";
import {
  ActionButton,
  DetailDrawer,
  DetailKeyValueGrid,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { DrilldownCashRow, DrilldownPaymentRow } from "@/lib/cockpit-api";
import {
  ENTRY_KIND_LABELS,
  formatDateId,
  formatRpExact,
  PAYMENT_KIND_LABELS,
  VERIFICATION_LABELS,
} from "./cockpit-utils";

export function CashEntryDetailDrawer({
  entry,
  onClose,
}: {
  entry: DrilldownCashRow | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(entry)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={entry ? (ENTRY_KIND_LABELS[entry.entry_kind] ?? entry.entry_kind) : "Rincian Buku Kas"}
      subtitle={entry ? `${entry.outlet_name ?? "Lintas Cabang"} · ${formatDateId(entry.occurred_at)}` : undefined}
      badge={
        entry ? (
          <StatusBadge
            label={entry.allocation === "PRIBADI" ? "Pribadi (Owner)" : "Bisnis"}
            tone={entry.allocation === "PRIBADI" ? "warning" : "info"}
          />
        ) : null
      }
      footer={
        <>
          <Link
            href="/finance?tab=ledger"
            className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)]"
          >
            Buka Buku Kas →
          </Link>
          <ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>
        </>
      }
    >
      {entry ? (
        <DetailKeyValueGrid
          items={[
            { label: "Arah Kas", value: entry.direction === "IN" ? "Kas Masuk" : "Kas Keluar" },
            {
              label: "Nominal",
              value: `${entry.direction === "IN" ? "+" : "−"} ${formatRpExact(entry.amount)}`,
              mono: true,
            },
            { label: "Tanggal", value: formatDateId(entry.occurred_at), mono: true },
            { label: "Cabang", value: entry.outlet_name ?? "Lintas Cabang" },
            { label: "Catatan", value: entry.notes, fullWidth: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}

export function PaymentEntryDetailDrawer({
  payment,
  onClose,
}: {
  payment: DrilldownPaymentRow | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(payment)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={payment ? `Pembayaran ${payment.order_no}` : "Rincian Pembayaran"}
      subtitle={payment ? `${payment.outlet_name} · ${formatDateId(payment.paid_at)}` : undefined}
      badge={
        payment ? (
          <StatusBadge
            label={VERIFICATION_LABELS[payment.verification_status] ?? payment.verification_status}
            tone={
              payment.verification_status === "PENDING_MANUAL"
                ? "warning"
                : payment.verification_status === "REJECTED"
                  ? "danger"
                  : "success"
            }
          />
        ) : null
      }
      footer={
        <>
          <Link
            href="/orders"
            className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)]"
          >
            Buka Pesanan →
          </Link>
          <ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>
        </>
      }
    >
      {payment ? (
        <DetailKeyValueGrid
          items={[
            { label: "No. Order", value: payment.order_no, mono: true },
            { label: "Cabang", value: payment.outlet_name },
            { label: "Metode Bayar", value: payment.payment_method_name },
            { label: "Jenis Pembayaran", value: PAYMENT_KIND_LABELS[payment.payment_kind] ?? payment.payment_kind },
            { label: "Nominal", value: formatRpExact(payment.amount), mono: true },
            { label: "Tanggal Bayar", value: formatDateId(payment.paid_at), mono: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}
