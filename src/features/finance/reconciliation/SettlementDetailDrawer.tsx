"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  DetailDrawer,
  DetailKeyValueGrid,
  ErrorState,
  ExternalLink,
  FeedbackBanner,
  formatIdr,
  RotateCcw,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  getReconSettlementDetail,
  getSettlementProofUrl,
  reverseReconSettlement,
  type GatewayReconSettlementDto,
} from "@/lib/gateway-recon-api";
import {
  itemKindMeta,
  providerLabel,
  settlementJournalStatusMeta,
} from "@/lib/gateway-recon-utils";
import type { FeedbackState } from "@/features/inventory/inventory-labels";
import { formatHumanDateTime } from "@/features/inventory/inventory-labels";

export function SettlementDetailDrawer({
  auth,
  settlement,
  canReverse,
  onClose,
  onSuccess,
}: {
  auth: TenantAuthOptions;
  settlement: GatewayReconSettlementDto | null;
  canReverse: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [revOpen, setRevOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [proofLoading, setProofLoading] = useState(false);

  useEffect(() => {
    setFeedback(null);
    setRevOpen(false);
    setReason("");
    setConfirmOpen(false);
  }, [settlement?.id]);

  const q = useQuery({
    queryKey: ["fin-recon", "detail", auth.tenantId, settlement?.id],
    queryFn: () => getReconSettlementDetail(auth, settlement!.id),
    enabled: Boolean(auth.token && auth.tenantId && settlement?.id),
  });

  const revMut = useMutation({
    mutationFn: () => reverseReconSettlement(auth, settlement!.id, reason.trim()),
    onSuccess: () => {
      setConfirmOpen(false);
      setRevOpen(false);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["fin-recon"] });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
      onSuccess("Batch settlement berhasil dibalik (append-only). Transaksi online kini tersedia kembali untuk dicocokkan ulang.");
      onClose();
    },
    onError: (e) => {
      setConfirmOpen(false);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membalik batch settlement." });
    },
  });

  async function openProof() {
    if (!settlement) return;
    setProofLoading(true);
    try {
      const res = await getSettlementProofUrl(auth, settlement.id);
      window.open(res.data.signed_url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membuka bukti rekening koran." });
    } finally {
      setProofLoading(false);
    }
  }

  const d = q.data?.data ?? settlement;
  const items = q.data?.data?.items ?? [];
  const jMeta = d ? settlementJournalStatusMeta(d.journal_status) : null;
  const canDoReverse = Boolean(canReverse && d && !d.is_reversal && !d.reversed_by_id);

  return (
    <>
      <DetailDrawer
        open={Boolean(settlement)}
        onClose={onClose}
        maxWidthClass="max-w-2xl"
        title={d ? `Settlement ${providerLabel(d.provider)} · ${d.bank_reference}` : "Detail Settlement"}
        subtitle={d ? `Tanggal cair: ${d.payout_date} · Dicatat: ${formatHumanDateTime(d.created_at)}` : undefined}
        badge={jMeta ? <StatusBadge label={jMeta.label} tone={jMeta.tone} dot /> : null}
        footer={
          <>
            {canDoReverse ? (
              <ActionButton type="button" variant="secondary" onClick={() => setRevOpen((v) => !v)}>
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Balik Batch
              </ActionButton>
            ) : null}
            <ActionButton type="button" variant="secondary" onClick={onClose}>
              Tutup
            </ActionButton>
          </>
        }
      >
        {d ? (
          <div className="space-y-4">
            <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

            <div className="flex flex-wrap items-center gap-2">
              {d.is_reversal ? <StatusBadge label="Entri Pembalik" tone="danger" dot /> : null}
              {d.reversed_by_id ? <StatusBadge label="Sudah Dibalik" tone="neutral" dot /> : null}
              {d.journal_entry_no ? (
                <Link
                  href={`/finance/gl?tab=journals&search=${encodeURIComponent(d.journal_entry_no)}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-2.5 py-1 font-mono text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)]"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  Jurnal {d.journal_entry_no}
                </Link>
              ) : null}
              {d.proof_asset_id ? (
                <button
                  type="button"
                  disabled={proofLoading}
                  onClick={() => void openProof()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-2.5 py-1 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)] disabled:opacity-50"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  {proofLoading ? "Membuka..." : "Lihat Bukti Rekening Koran"}
                </button>
              ) : null}
            </div>

            <DetailKeyValueGrid
              columns={3}
              items={[
                { label: "Bruto (Net Refund)", value: formatIdr(d.gross_amount), mono: true },
                { label: "Total MDR + PPN", value: formatIdr(d.total_fee_amount), mono: true },
                { label: "Diterima Bersih", value: formatIdr(d.net_received), mono: true },
                { label: "Selisih Bank", value: formatIdr(d.variance_amount), mono: true },
                { label: "Rincian MDR / PPN", value: `${formatIdr(d.total_mdr_fee)} / ${formatIdr(d.total_ppn_fee)}`, mono: true },
                { label: "Dicatat Oleh", value: d.created_by_name ?? "Sistem" },
              ]}
            />

            {d.reversal_reason ? (
              <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/40 p-3 text-xs text-[var(--warning-fg)]">
                <strong className="block">Alasan Pembalikan:</strong>
                {d.reversal_reason}
              </div>
            ) : null}

            {revOpen ? (
              <div className="space-y-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 p-3">
                <label htmlFor="gw-rev-reason" className="block text-xs font-semibold text-[var(--danger-fg)]">
                  Alasan Pembalikan Batch (min. 5 karakter)
                </label>
                <textarea
                  id="gw-rev-reason"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Mis. Salah referensi mutasi bank atau nominal pencairan belum lengkap..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]"
                />
                <div className="flex justify-end gap-2">
                  <ActionButton type="button" variant="secondary" onClick={() => setRevOpen(false)}>Batal</ActionButton>
                  <ActionButton type="button" disabled={reason.trim().length < 5} onClick={() => setConfirmOpen(true)}>
                    Konfirmasi Balik
                  </ActionButton>
                </div>
              </div>
            ) : null}

            {q.isLoading ? (
              <SkeletonBlock className="h-28 w-full" />
            ) : q.isError ? (
              <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
            ) : items.length > 0 ? (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                  Rincian Baris Clearing ({items.length} baris)
                </h3>
                <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                  {items.map((it) => {
                    const km = itemKindMeta(it.item_kind);
                    return (
                      <div key={it.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge label={km.label} tone={km.tone} />
                            {it.order_no ? (
                              <span className="font-mono font-semibold text-[var(--primary)]">{it.order_no}</span>
                            ) : (
                              <span className="text-[11px] text-[var(--text-muted)]">Manual / Agregat</span>
                            )}
                            {it.provider_ref ? (
                              <span className="font-mono text-[10px] text-[var(--text-muted)]">Ref: {it.provider_ref}</span>
                            ) : null}
                          </div>
                          {it.memo ? <p className="text-[11px] text-[var(--text-muted)]">{it.memo}</p> : null}
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <p className="font-bold text-[var(--text)]">{formatIdr(it.gross_amount)}</p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            MDR {formatIdr(it.fee_amount)} · PPN {formatIdr(it.ppn_fee_amount)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </DetailDrawer>

      <ConfirmDialog
        open={confirmOpen}
        title="Balik Batch Settlement Gateway?"
        description="Baris pembalik append-only akan dibuat, jurnal GL (bila ada) dibalik otomatis, dan seluruh order_payments terkait bebas untuk dicocokkan ulang."
        confirmLabel="Ya, Balik Batch"
        danger
        loading={revMut.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => revMut.mutate()}
      />
    </>
  );
}
