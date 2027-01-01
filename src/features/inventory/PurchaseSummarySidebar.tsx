"use client";

import Link from "next/link";
import {
  ActionButton,
  ContextualGuideBanner,
  FeedbackBanner,
  MoneyText,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { PurchasePaymentStatus } from "@/lib/f4-api";
import { PAY_STATUS_META, type FeedbackState } from "./inventory-labels";

interface PurchaseSummarySidebarProps {
  payStatus: PurchasePaymentStatus;
  lineCount: number;
  totalCostStr: string;
  paidPreview: string;
  remainingPreview: string;
  feedback: FeedbackState;
  isSaving: boolean;
  hasItemSelected: boolean;
  onDismissFeedback: () => void;
}

export function PurchaseSummarySidebar({
  payStatus,
  lineCount,
  totalCostStr,
  paidPreview,
  remainingPreview,
  feedback,
  isSaving,
  hasItemSelected,
  onDismissFeedback,
}: PurchaseSummarySidebarProps) {
  const payMeta = PAY_STATUS_META[payStatus] ?? { label: payStatus, tone: "neutral" as const };

  return (
    <div className="space-y-4">
      <ContextualGuideBanner
        storageKey="purchase-create-guide"
        title="Panduan Singkat Pencatatan Pembelian"
        summary="Pilih outlet, pemasok, lalu tambahkan bahan/kemasan sesuai nota. Lokasi simpan, kedaluwarsa, konversi satuan, dan total biaya terisi otomatis."
        compact
        defaultOpen={!hasItemSelected}
        items={[
          { term: "Lot FEFO", description: "Setiap baris membentuk lot unik agar stok lama terpakai lebih dulu." },
          { term: "Alokasi Kas", description: "Pembayaran pembelian bahan selalu dicatat pada kas BISNIS." },
          { term: "Biaya Acuan HPP", description: "Lot gratis (Rp 0) otomatis tidak menimpa biaya acuan lama." },
        ]}
      />

      <SurfaceCard className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--text)]">Ringkasan Pembelian</h2>
          <StatusBadge label={payMeta.label} tone={payMeta.tone} dot />
        </div>
        <div className="space-y-2 border-y border-[var(--border)] py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Alokasi Buku Kas</span>
            <StatusBadge label="Kas BISNIS" tone="info" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Jumlah Baris Lot</span>
            <span className="font-mono font-semibold tabular-nums">{lineCount}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Total Tagihan</span>
            <MoneyText value={totalCostStr} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Dibayar Saat Ini</span>
            <MoneyText value={paidPreview} />
          </div>
          <div className="flex items-center justify-between font-bold">
            <span>Sisa Hutang</span>
            <MoneyText value={remainingPreview} />
          </div>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          {payStatus === "TEMPO"
            ? "Seluruh nilai dicatat sebagai hutang supplier tanpa memotong kas saat ini."
            : "Pembayaran awal tercatat otomatis di riwayat bayar supplier dan buku kas BISNIS (dikecualikan dari opex P&L ganda)."}
        </p>
        <FeedbackBanner feedback={feedback} onDismiss={onDismissFeedback} />
        <div className="flex flex-col gap-2">
          <ActionButton type="submit" disabled={isSaving} className="w-full justify-center">
            {isSaving ? "Menyimpan..." : "Simpan Pembelian & Terbitkan Lot"}
          </ActionButton>
          <Link
            href="/inventory?tab=purchases"
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
          >
            Batal
          </Link>
        </div>
      </SurfaceCard>
    </div>
  );
}
