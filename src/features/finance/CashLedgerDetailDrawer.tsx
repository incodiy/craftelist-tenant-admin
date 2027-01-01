"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  DetailDrawer,
  DetailKeyValueGrid,
  ExternalLink,
  FeedbackBanner,
  FileText,
  formatIdr,
  RotateCcw,
  StatusBadge,
} from "@craftelist/ui/primitives";
import {
  canReverseCashEntry,
  getEntryKindLabel,
  getSourceModuleLink,
} from "@/lib/cash-ledger-utils";
import {
  getCashLedgerProofUrl,
  reverseCashLedgerEntry,
  type CashLedgerEntryDto,
} from "@/lib/f7-api";

export function CashLedgerDetailDrawer({
  entry,
  onClose,
  canReversePerm,
  isOwner,
  onReversed,
}: {
  entry: CashLedgerEntryDto | null;
  onClose: () => void;
  canReversePerm: boolean;
  isOwner: boolean;
  onReversed?: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [reversalMode, setReversalMode] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [idemKey, setIdemKey] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [openingProof, setOpeningProof] = useState(false);

  useEffect(() => {
    setFeedback(null);
    setReversalMode(false);
    setConfirmOpen(false);
    setReason("");
    setIdemKey(entry ? `cash-rev-${entry.id}-${crypto.randomUUID()}` : "");
  }, [entry?.id]);

  const reverseMut = useMutation({
    mutationFn: () => {
      if (!entry) throw new Error("Entri tidak ditemukan.");
      return reverseCashLedgerEntry(entry.id, { reason: reason.trim() }, idemKey || undefined);
    },
    onSuccess: () => {
      setConfirmOpen(false);
      setReversalMode(false);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["finance"] });
      onReversed?.("Entri pembalik (append-only) berhasil dibuat.");
      onClose();
    },
    onError: (err) => {
      setConfirmOpen(false);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membuat entri pembalik.",
      });
    },
  });

  async function handleOpenProof() {
    if (!entry?.proof_asset_id || openingProof) return;
    setOpeningProof(true);
    setFeedback(null);
    try {
      const res = await getCashLedgerProofUrl(entry.id);
      window.open(res.data.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memuat tautan bukti struk.",
      });
    } finally {
      setOpeningProof(false);
    }
  }

  function handleRequestConfirm() {
    if (reason.trim().length < 3) {
      setFeedback({ kind: "error", text: "Alasan pembalikan wajib minimal 3 karakter." });
      return;
    }
    setFeedback(null);
    setConfirmOpen(true);
  }

  const reversible = entry ? canReverseCashEntry(entry, canReversePerm, isOwner) : false;
  const sourceLink = entry ? getSourceModuleLink(entry.ref_table) : null;

  return (
    <>
      <DetailDrawer
        open={Boolean(entry)}
        onClose={onClose}
        maxWidthClass="max-w-lg"
        title="Detail Entri Buku Kas"
        subtitle="Catatan kas bersifat append-only (koreksi hanya melalui entri pembalik baru)."
        badge={
          entry ? (
            <StatusBadge
              label={entry.allocation === "BISNIS" ? "Kas Bisnis" : "Pribadi · Di Luar P&L"}
              tone={entry.allocation === "BISNIS" ? "success" : "neutral"}
              dot
            />
          ) : null
        }
        footer={
          <>
            {reversible && !reversalMode ? (
              <ActionButton
                variant="secondary"
                onClick={() => setReversalMode(true)}
                className="border-[var(--danger)]/40 text-[var(--danger-fg)]"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Balik Entri
              </ActionButton>
            ) : null}
            <ActionButton variant="secondary" onClick={onClose}>
              Tutup
            </ActionButton>
          </>
        }
      >
        {entry ? (
          <div className="space-y-4">
            <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

            {entry.is_reversed ? (
              <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/40 px-3.5 py-2.5 text-xs text-[var(--warning-fg)]">
                Entri ini <strong>sudah dibalik</strong> oleh entri pembalik sehingga dampak bersihnya menjadi Rp 0.
              </div>
            ) : entry.reversal_of_id ? (
              <div className="rounded-xl border border-[var(--info)]/40 bg-[var(--info-bg)]/40 px-3.5 py-2.5 text-xs text-[var(--info-fg)]">
                Ini adalah <strong>entri pembalik</strong>. Alasan: {entry.reversal_reason ?? "—"}
              </div>
            ) : null}

            <DetailKeyValueGrid
              items={[
                { label: "Waktu Transaksi", value: new Date(entry.occurred_at).toLocaleString("id-ID"), mono: true },
                { label: "Arah Arus Kas", value: entry.direction === "IN" ? "Kas Masuk" : "Kas Keluar" },
                { label: "Jenis Entri", value: getEntryKindLabel(entry.entry_kind) },
                { label: "Nominal", value: formatIdr(entry.amount), mono: true },
                { label: "Cabang / Outlet", value: entry.outlet_name ?? "Tingkat Pusat (Semua Cabang)" },
                { label: "Kategori Biaya", value: entry.expense_category_name ?? "—" },
                { label: "Dicatat Oleh", value: entry.created_by_name ?? "Sistem Otomatis" },
                { label: "Kunci Idempotensi", value: entry.idempotency_key, mono: true },
                { label: "Catatan Lengkap", value: entry.notes, fullWidth: true },
              ]}
            />

            {reversalMode && reversible ? (
              <div className="space-y-2.5 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/25 p-3.5">
                <p className="text-xs font-bold text-[var(--danger-fg)]">Buat Entri Pembalik (Append-Only)</p>
                <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
                  <span>Alasan Pembalikan *</span>
                  <textarea
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Mis. Salah input nominal gas oven 12kg"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-normal text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <ActionButton variant="danger" onClick={handleRequestConfirm} className="min-h-9 text-xs">
                    Lanjutkan Balik Entri
                  </ActionButton>
                  <ActionButton
                    variant="secondary"
                    onClick={() => { setReversalMode(false); setReason(""); setFeedback(null); }}
                    className="min-h-9 text-xs"
                  >
                    Batal
                  </ActionButton>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              {sourceLink ? (
                <Link
                  href={sourceLink.href}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Buka Modul Sumber: {sourceLink.label}
                </Link>
              ) : null}

              {entry.proof_asset_id ? (
                <ActionButton
                  variant="secondary"
                  disabled={openingProof}
                  onClick={() => void handleOpenProof()}
                  className="min-h-9 text-xs"
                >
                  <FileText className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  {openingProof ? "Membuka..." : "Lihat Bukti Struk (Privat)"}
                </ActionButton>
              ) : null}
            </div>
          </div>
        ) : null}
      </DetailDrawer>

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Balik Entri Buku Kas"
        description={
          entry
            ? `Buat entri pembalik sebesar ${formatIdr(entry.amount)} dengan alasan "${reason.trim()}"? Baris asli tetap tersimpan secara permanen.`
            : ""
        }
        confirmLabel="Ya, Buat Pembalik"
        danger
        loading={reverseMut.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => reverseMut.mutate()}
      />
    </>
  );
}
