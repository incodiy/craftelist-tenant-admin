"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CraftSingleImageUpload } from "@craftelist/ui/media";
import {
  ActionButton,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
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
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { BasicRefItem } from "@/lib/f6a-api";
import {
  getReceivableDetail,
  getReceivablePaymentProofUrl,
  recordReceivablePayment,
  reverseReceivablePayment,
  updateReceivableV2,
  uploadPaymentProofToStorage,
  writeOffReceivable,
  type ReceivableItemDto,
  type ReceivablePaymentDto,
} from "@/lib/payables-ar-api";
import {
  computePresetAmount,
  describeCashPnlImpact,
  formatDaysOverdueLabel,
  getReceivableStatusMeta,
  toJakartaNoonIso,
} from "@/lib/payables-ar-utils";
import { compareDecimalStringsSafe, formatHumanDateTime, type FeedbackState } from "@/features/inventory/inventory-labels";

const PROOF_MIMES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];

export function ReceivableDetailDrawer({
  receivableId,
  canReverse,
  onClose,
  onSuccess,
}: {
  receivableId: string | null;
  canReverse: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [revTarget, setRevTarget] = useState<ReceivablePaymentDto | null>(null);
  const [revReason, setRevReason] = useState("");
  const [confirmRev, setConfirmRev] = useState(false);
  const [writeOffOpen, setWriteOffOpen] = useState(false);
  const [woReason, setWoReason] = useState("");
  const [confirmWo, setConfirmWo] = useState(false);

  const q = useQuery({
    queryKey: ["payables-ar", "ar-detail", receivableId],
    queryFn: () => getReceivableDetail(receivableId!),
    enabled: Boolean(receivableId),
  });

  useEffect(() => {
    setFeedback(null);
    setRevTarget(null);
    setRevReason("");
    setWriteOffOpen(false);
    setWoReason("");
  }, [receivableId]);

  const revMut = useMutation({
    mutationFn: () => reverseReceivablePayment(receivableId!, revTarget!.id, revReason.trim()),
    onSuccess: () => {
      setConfirmRev(false);
      setRevTarget(null);
      setRevReason("");
      void qc.invalidateQueries({ queryKey: ["payables-ar"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
      onSuccess("Pembayaran piutang B2B berhasil dibalik (append-only).");
    },
    onError: (e) => {
      setConfirmRev(false);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membalik pembayaran." });
    },
  });

  const woMut = useMutation({
    mutationFn: () => writeOffReceivable(receivableId!, woReason.trim()),
    onSuccess: () => {
      setConfirmWo(false);
      setWriteOffOpen(false);
      setWoReason("");
      void qc.invalidateQueries({ queryKey: ["payables-ar"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
      onSuccess("Piutang B2B berhasil dihapusbukukan (WRITTEN_OFF).");
    },
    onError: (e) => {
      setConfirmWo(false);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus buku piutang." });
    },
  });

  async function openProof(pid: string) {
    try {
      const res = await getReceivablePaymentProofUrl(receivableId!, pid);
      window.open(res.data.signed_url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membuka bukti." });
    }
  }

  const d = q.data?.data;
  const r = d?.receivable;
  const meta = r ? getReceivableStatusMeta(r.effective_status) : null;
  const canWo = Boolean(canReverse && r && r.status !== "PAID" && r.status !== "WRITTEN_OFF");

  return (
    <>
      <DetailDrawer
        open={Boolean(receivableId)}
        onClose={onClose}
        maxWidthClass="max-w-2xl"
        title={r ? `Invoice B2B ${r.invoice_no}` : "Detail Piutang B2B"}
        subtitle={r ? `${r.customer_name}${r.outlet_name ? ` · ${r.outlet_name}` : ""}` : "Memuat..."}
        badge={meta ? <StatusBadge label={meta.label} tone={meta.tone} dot /> : null}
        footer={
          <>
            {canWo ? (
              <ActionButton type="button" variant="secondary" onClick={() => setWriteOffOpen((v) => !v)}>
                Hapus Buku
              </ActionButton>
            ) : null}
            <ActionButton type="button" variant="secondary" onClick={onClose}>Tutup</ActionButton>
          </>
        }
      >
        <div className="space-y-4">
          <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
          {q.isLoading ? (
            <div className="space-y-3"><SkeletonBlock className="h-24 w-full" /><SkeletonBlock className="h-36 w-full" /></div>
          ) : q.isError ? (
            <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
          ) : r ? (
            <>
              <DetailKeyValueGrid
                columns={3}
                items={[
                  { label: "Total Tagihan", value: formatIdr(r.total_amount), mono: true },
                  { label: "Sudah Dibayar", value: formatIdr(r.paid_amount), mono: true },
                  { label: "Sisa Piutang", value: formatIdr(r.balance_due), mono: true },
                  { label: "Jatuh Tempo", value: `${r.due_date} (${formatDaysOverdueLabel(r.days_overdue, r.due_date)})`, mono: true },
                  { label: "Order Terkait", value: r.order_no ? <Link href="/orders" className="text-[var(--primary)] hover:underline">{r.order_no}</Link> : "Invoice manual" },
                  { label: "Dibuat Oleh", value: r.created_by_name ?? "Sistem" },
                ]}
              />
              {r.notes ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs whitespace-pre-line text-[var(--text-muted)]">
                  <strong className="block text-[var(--text)]">Catatan</strong>
                  {r.notes}
                </div>
              ) : null}

              {writeOffOpen ? (
                <div className="space-y-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 p-3">
                  <label htmlFor="wo-reason" className="block text-xs font-semibold text-[var(--danger-fg)]">
                    Alasan Hapus Buku (min. 5 karakter)
                  </label>
                  <textarea id="wo-reason" rows={2} value={woReason} onChange={(e) => setWoReason(e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs" placeholder="Mis. Klien dinyatakan pailit / tidak tertagih > 180 hari" />
                  <div className="flex justify-end gap-2">
                    <ActionButton type="button" variant="secondary" onClick={() => setWriteOffOpen(false)}>Batal</ActionButton>
                    <ActionButton type="button" disabled={woReason.trim().length < 5} onClick={() => setConfirmWo(true)}>Konfirmasi Hapus Buku</ActionButton>
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                  Histori Pembayaran &amp; Saldo Berjalan ({d.payments.length})
                </h3>
                {d.payments.length === 0 ? (
                  <p className="rounded-xl border border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
                    Belum ada pembayaran masuk untuk invoice ini.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {d.payments.map((p) => (
                      <div key={p.id} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3 text-xs">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[var(--text)]">{p.payment_method_name ?? "Metode Bayar"}</span>
                              {p.is_reversal ? <StatusBadge label="Pembalik" tone="danger" /> : null}
                              {p.reversed_by_id ? <StatusBadge label="Sudah Dibalik" tone="neutral" /> : null}
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {formatHumanDateTime(p.paid_at)} · {p.created_by_name ?? "Sistem"}
                              {p.notes ? ` · ${p.notes}` : ""}
                            </p>
                            <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                              Sisa setelah transaksi: {formatIdr(p.remaining_balance)} ({getReceivableStatusMeta(p.resulting_status).label})
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1.5">
                            <span className={`font-mono text-sm font-bold tabular-nums ${p.is_reversal ? "text-[var(--danger-fg)]" : "text-[var(--success-fg)]"}`}>
                              {p.is_reversal ? `- ${formatIdr(String(Math.abs(Number(p.amount))))}` : `+ ${formatIdr(p.amount)}`}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {p.proof_asset_id ? (
                                <button type="button" onClick={() => void openProof(p.id)} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 text-[10px] font-semibold text-[var(--primary)] hover:border-[var(--primary)]/50">
                                  <ExternalLink className="h-3 w-3" /> Bukti
                                </button>
                              ) : null}
                              {canReverse && !p.is_reversal && !p.reversed_by_id && r.status !== "WRITTEN_OFF" ? (
                                <button type="button" onClick={() => { setRevTarget(p); setRevReason(""); }} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 text-[10px] font-semibold text-[var(--danger-fg)] hover:border-[var(--danger)]/50">
                                  <RotateCcw className="h-3 w-3" /> Balik
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        {revTarget?.id === p.id ? (
                          <div className="space-y-2 border-t border-[var(--border)] pt-2">
                            <textarea rows={2} value={revReason} onChange={(e) => setRevReason(e.target.value)} placeholder="Alasan pembalikan (min. 5 karakter)..." className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs" />
                            <div className="flex justify-end gap-2">
                              <ActionButton type="button" variant="secondary" onClick={() => setRevTarget(null)}>Batal</ActionButton>
                              <ActionButton type="button" disabled={revReason.trim().length < 5} onClick={() => setConfirmRev(true)}>Konfirmasi Balik</ActionButton>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </DetailDrawer>
      <ConfirmDialog open={confirmRev} title="Balik Pembayaran Piutang?" description="Entri pembalik append-only akan dibuat di riwayat pembayaran dan buku kas bisnis." confirmLabel="Ya, Balik" loading={revMut.isPending} onCancel={() => setConfirmRev(false)} onConfirm={() => revMut.mutate()} />
      <ConfirmDialog open={confirmWo} title="Hapus Buku Piutang B2B?" description="Status invoice berubah permanen menjadi WRITTEN_OFF dan tidak dapat menerima pembayaran lagi." confirmLabel="Ya, Hapus Buku" loading={woMut.isPending} onCancel={() => setConfirmWo(false)} onConfirm={() => woMut.mutate()} />
    </>
  );
}

export function ReceivablePaymentDrawer({
  receivable,
  paymentMethods,
  todayIso,
  onClose,
  onSuccess,
}: {
  receivable: ReceivableItemDto | null;
  paymentMethods: BasicRefItem[];
  todayIso?: string;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const idemRef = useRef("");
  const [pmId, setPmId] = useState("");
  const [amount, setAmount] = useState("");
  const [paidDate, setPaidDate] = useState("");
  const [proofId, setProofId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    if (!receivable) return;
    idemRef.current = `ar-pay-${crypto.randomUUID()}`;
    setPmId("");
    setAmount(receivable.balance_due);
    setPaidDate(todayIso ?? "");
    setProofId(null);
    setNotes("");
    setConfirmOpen(false);
    setFeedback(null);
  }, [receivable, todayIso]);

  const impact = describeCashPnlImpact("AR");
  const mut = useMutation({
    mutationFn: () =>
      recordReceivablePayment(
        receivable!.id,
        {
          payment_method_id: pmId,
          amount: amount.trim(),
          paid_at: paidDate ? toJakartaNoonIso(paidDate) : undefined,
          proof_asset_id: proofId,
          notes: notes.trim() || null,
        },
        idemRef.current,
      ),
    onSuccess: () => {
      idemRef.current = "";
      setConfirmOpen(false);
      void qc.invalidateQueries({ queryKey: ["payables-ar"] });
      void qc.invalidateQueries({ queryKey: ["fin-recon", "receivables"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
      onSuccess("Pembayaran piutang B2B dicatat ke buku kas (AR_PAYMENT).");
      onClose();
    },
    onError: (e) => {
      setConfirmOpen(false);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mencatat pembayaran." });
    },
  });

  function onValidate(e: FormEvent) {
    e.preventDefault();
    if (!receivable) return;
    setFeedback(null);
    if (!pmId || compareDecimalStringsSafe(amount, "0") <= 0) {
      setFeedback({ kind: "error", text: "Metode pembayaran dan nominal valid wajib diisi." });
      return;
    }
    if (compareDecimalStringsSafe(amount, receivable.balance_due) > 0) {
      setFeedback({ kind: "error", text: `Nominal melebihi sisa piutang (${formatIdr(receivable.balance_due)}).` });
      return;
    }
    setConfirmOpen(true);
  }

  return (
    <>
      <DetailDrawer
        open={Boolean(receivable)}
        onClose={onClose}
        maxWidthClass="max-w-lg"
        title={receivable ? `Terima Pembayaran ${receivable.invoice_no}` : "Terima Pembayaran"}
        subtitle={receivable ? `${receivable.customer_name} — sisa ${formatIdr(receivable.balance_due)}` : undefined}
        footer={
          <>
            <ActionButton type="submit" form="ar-pay-form" disabled={mut.isPending}>{mut.isPending ? "Menyimpan..." : "Simpan Pembayaran"}</ActionButton>
            <ActionButton type="button" variant="secondary" onClick={onClose}>Batal</ActionButton>
          </>
        }
      >
        {receivable ? (
          <form id="ar-pay-form" onSubmit={onValidate} className="space-y-4">
            <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
            <div className="space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/35 p-3 text-[11px] text-[var(--text-muted)]">
              <p><strong className="text-[var(--text)]">Dampak Kas:</strong> {impact.cashImpact}</p>
              <p><strong className="text-[var(--text)]">Dampak P&amp;L:</strong> {impact.pnlImpact}</p>
              <p>{impact.glNote}</p>
            </div>
            <CraftSelect id="ar-pm" label="Metode Pembayaran" value={pmId} onChange={setPmId} placeholder="Pilih metode pembayaran aktif" options={paymentMethods.filter((pm) => pm.is_active !== false).map((pm) => ({ value: pm.id, label: pm.name }))} />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="ar-amt" className="text-xs font-semibold text-[var(--text)]">Nominal Diterima (Rp)</label>
                <div className="flex gap-1">
                  {([25, 50, 100] as const).map((pct) => (
                    <button key={pct} type="button" onClick={() => setAmount(computePresetAmount(receivable.balance_due, pct))} className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--primary)]">
                      {pct === 100 ? "Lunas" : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>
              <FormattedNumberInput id="ar-amt" value={amount} onValueChange={setAmount} allowDecimal className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ar-paid-date" className="block text-xs font-semibold text-[var(--text)]">Tanggal Diterima</label>
              <CraftDateInput id="ar-paid-date" ariaLabel="Tanggal Diterima" value={paidDate} max={todayIso || undefined} onChange={setPaidDate} />
            </div>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan / referensi transfer (opsional)" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            <CraftSingleImageUpload
              visibility="private_assets"
              valueLabel="Bukti Transfer Masuk (opsional)"
              helperText="JPEG, PNG, WebP, atau PDF maks. 5 MB."
              maxFileSizeMB={5}
              allowedMimeTypes={PROOF_MIMES}
              stripExif={false}
              optimizeWebP={false}
              enableImageStudio={false}
              disabled={mut.isPending}
              onUpload={async (file) => {
                const res = await uploadPaymentProofToStorage(file);
                return { id: res.assetId, url: "", title: file.name, mimeType: file.type, sizeBytes: file.size };
              }}
              onUploaded={(res) => setProofId(res.id)}
              onRemove={() => setProofId(null)}
            />
          </form>
        ) : null}
      </DetailDrawer>
      <ConfirmDialog open={confirmOpen} title="Konfirmasi Penerimaan Piutang?" description={receivable ? `Nominal ${formatIdr(amount)} untuk ${receivable.invoice_no} akan masuk ke Buku Kas Bisnis (AR_PAYMENT).` : ""} confirmLabel="Ya, Simpan" loading={mut.isPending} onCancel={() => setConfirmOpen(false)} onConfirm={() => mut.mutate()} />
    </>
  );
}

export function ReceivableEditDrawer({
  receivable,
  onClose,
  onSuccess,
}: {
  receivable: ReceivableItemDto | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!receivable) return;
    setDueDate(receivable.due_date);
    setNotes(receivable.notes ?? "");
    setErr(null);
  }, [receivable]);

  const mut = useMutation({
    mutationFn: () =>
      updateReceivableV2(receivable!.id, {
        due_date: dueDate || undefined,
        notes: notes.trim() || undefined,
        clear_notes: !notes.trim(),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["payables-ar"] });
      void qc.invalidateQueries({ queryKey: ["fin-recon", "receivables"] });
      onSuccess("Jatuh tempo & catatan piutang B2B diperbarui.");
      onClose();
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Gagal memperbarui piutang."),
  });

  return (
    <DetailDrawer open={Boolean(receivable)} onClose={onClose} maxWidthClass="max-w-md" title={receivable ? `Edit Piutang ${receivable.invoice_no}` : "Edit Piutang"} subtitle={receivable?.customer_name}>
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-3">
        {err ? <ErrorState message={err} onRetry={() => setErr(null)} /> : null}
        <div className="space-y-1 text-xs font-semibold">
          <label htmlFor="ar-edit-due" className="block">Jatuh Tempo</label>
          <CraftDateInput id="ar-edit-due" value={dueDate} onChange={setDueDate} allowClear={false} required />
        </div>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Catatan</span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-normal" />
        </label>
        <div className="flex justify-end gap-2">
          <ActionButton type="button" variant="secondary" onClick={onClose}>Batal</ActionButton>
          <ActionButton type="submit" disabled={mut.isPending}>{mut.isPending ? "Menyimpan..." : "Simpan"}</ActionButton>
        </div>
      </form>
    </DetailDrawer>
  );
}
