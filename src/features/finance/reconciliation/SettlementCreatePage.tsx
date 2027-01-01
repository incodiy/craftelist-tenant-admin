"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftDateInput,
  CraftSelect,
  ErrorState,
  FeedbackBanner,
  FileSpreadsheet,
  formatIdr,
  Plus,
  Search,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { PrivateAssetUploadField } from "@/components/PrivateAssetUploadField";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useGlPermissions } from "@/hooks/useGlPermissions";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import {
  createReconSettlement,
  listUnsettledPayments,
  type CsvPreviewRowDto,
  type UnsettledGatewayPaymentDto,
} from "@/lib/gateway-recon-api";
import {
  computeSettlementPreview,
  ITEM_KIND_OPTIONS,
  PROVIDER_OPTIONS,
  type SettlementDraftItem,
} from "@/lib/gateway-recon-utils";
import { listOutlets } from "@/lib/outlets-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { FeedbackState } from "@/features/inventory/inventory-labels";
import { CsvImportModal } from "./CsvImportModal";
import { UnsettledPickerModal } from "./UnsettledPickerModal";

function makeManualLine(): SettlementDraftItem {
  return {
    key: crypto.randomUUID(),
    order_payment_id: null,
    item_kind: "PAYMENT",
    gross_amount: "",
    fee_amount: "0",
    ppn_fee_amount: "0",
    memo: "",
  };
}

export function SettlementCreatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const idemRef = useRef(`gw-settle-${crypto.randomUUID()}`);

  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const { isFullscreen, toggleFullscreen } = useFullscreen({ nativeOnly: true, exitOnUnmount: false });

  const [provider, setProvider] = useState("MIDTRANS");
  const [payoutDate, setPayoutDate] = useState("");
  const [bankRef, setBankRef] = useState("");
  const [outletId, setOutletId] = useState("");
  const [netReceived, setNetReceived] = useState("");
  const [proofAssetId, setProofAssetId] = useState<string | null>(null);
  const [lines, setLines] = useState<SettlementDraftItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(
    `${lines.length}:${proofAssetId ? "1" : "0"}`,
  );

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const perms = useGlPermissions(auth);
  const { todayIso } = useTenantTimezone(auth);
  useUnsavedChangesGuard(dirty);

  useEffect(() => {
    if (!payoutDate && todayIso) setPayoutDate(todayIso);
  }, [payoutDate, todayIso]);

  const prefillIdsRaw = searchParams.get("payment_ids") ?? "";
  const prefillIds = useMemo(
    () => new Set(prefillIdsRaw.split(",").map((s) => s.trim()).filter(Boolean)),
    [prefillIdsRaw],
  );
  const prefillDone = useRef(false);

  const outletsQ = useQuery({
    queryKey: ["gw-create", "outlets", activeTenantId],
    queryFn: () => listOutlets(auth, { page: 1, per_page: 100 }),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const prefillQ = useQuery({
    queryKey: ["gw-create", "prefill-unsettled", activeTenantId, prefillIdsRaw],
    queryFn: () => listUnsettledPayments(auth, { page: 1, per_page: 100 }),
    enabled: Boolean(accessToken && activeTenantId && prefillIds.size > 0 && !prefillDone.current),
  });

  useEffect(() => {
    if (prefillDone.current || !prefillQ.data?.data?.length || prefillIds.size === 0) return;
    const picked = prefillQ.data.data.filter((p) => prefillIds.has(p.id));
    if (picked.length > 0) {
      prefillDone.current = true;
      setLines(picked.map(fromUnsettled));
      setDirty(true);
    }
  }, [prefillQ.data, prefillIds]);

  function fromUnsettled(p: UnsettledGatewayPaymentDto): SettlementDraftItem {
    const isNeg = p.signed_clearing_amount.startsWith("-");
    return {
      key: crypto.randomUUID(),
      order_payment_id: p.id,
      order_no: p.order_no,
      provider_ref: p.provider_ref,
      item_kind: isNeg ? "REFUND" : "PAYMENT",
      gross_amount: p.signed_clearing_amount,
      fee_amount: p.gateway_fee_amount,
      ppn_fee_amount: "0",
      memo: p.provider_ref ? `Ref ${p.provider_ref}` : `Order ${p.order_no}`,
    };
  }

  function applyCsvRows(rows: CsvPreviewRowDto[]) {
    const mapped: SettlementDraftItem[] = rows.map((r) => ({
      key: crypto.randomUUID(),
      order_payment_id: r.matched_order_payment_id ?? null,
      order_no: r.matched_order_no ?? null,
      provider_ref: r.reference_code || null,
      item_kind: (r.item_kind as SettlementDraftItem["item_kind"]) || "PAYMENT",
      gross_amount: r.gross_amount,
      fee_amount: r.fee_amount,
      ppn_fee_amount: r.ppn_fee_amount,
      memo: r.memo ?? r.reference_code ?? "",
    }));
    // Prepend newest rows so user sees them immediately at top
    setLines((prev) => [...mapped, ...prev]);
    setDirty(true);
    setFeedback({ kind: "success", text: `${mapped.length} baris valid dari CSV ditambahkan ke daftar clearing.` });
  }

  const preview = useMemo(() => computeSettlementPreview(lines, netReceived), [lines, netReceived]);
  const pickedOpIds = useMemo(
    () => new Set(lines.map((l) => l.order_payment_id).filter((v): v is string => Boolean(v))),
    [lines],
  );

  const saveMut = useMutation({
    mutationFn: () =>
      createReconSettlement(auth, {
        provider,
        payout_date: payoutDate,
        bank_reference: bankRef.trim(),
        net_received: netReceived.trim() || "0",
        idempotency_key: idemRef.current,
        outlet_id: outletId || null,
        proof_asset_id: proofAssetId,
        items: lines.map((l) => ({
          order_payment_id: l.order_payment_id,
          item_kind: l.item_kind,
          gross_amount: l.gross_amount.trim() || "0",
          fee_amount: l.fee_amount.trim() || "0",
          ppn_fee_amount: l.ppn_fee_amount.trim() || "0",
          memo: l.memo.trim() || null,
        })),
      }),
    onSuccess: () => {
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ["fin-recon"] });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
      router.push("/finance/reconciliation?tab=settlements");
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan batch settlement." }),
  });

  function updateLine(key: string, patch: Partial<SettlementDraftItem>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
    setDirty(true);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!bankRef.trim() || !payoutDate) {
      setFeedback({ kind: "error", text: "Provider, tanggal cair, dan referensi bank wajib diisi." });
      return;
    }
    if (lines.length === 0) {
      setFeedback({ kind: "error", text: "Tambahkan minimal 1 transaksi clearing atau penyesuaian manual." });
      return;
    }
    if (preview.hasSignError) {
      setFeedback({ kind: "error", text: "Periksa tanda nominal: Pembayaran harus > 0, Refund/Chargeback harus negatif (< 0), dan biaya tidak boleh negatif." });
      return;
    }
    saveMut.mutate();
  }

  const canSave = Boolean(perms.canManageGl && bankRef.trim() && payoutDate && lines.length > 0 && !preview.hasSignError);
  const outlets = outletsQ.data?.data ?? [];

  return (
    <div className="space-y-4">
      <CatalogStickyBar
        backHref="/finance/reconciliation"
        backLabel="Kembali ke Rekonsiliasi Gateway"
        title="Catat Batch Settlement Gateway"
        subtitle="Cocokkan transaksi online (T+0) dengan dana cair di bank, fee MDR+PPN, refund/chargeback, dan selisih pembulatan."
        badgeLabel="Append-Only"
        badgeTone="info"
        isDirty={dirty}
        isSaving={saveMut.isPending}
        canSave={canSave}
        formId="gw-settle-form"
        saveLabel="Simpan Settlement"
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {outletsQ.isError ? <ErrorState message={`Gagal memuat cabang: ${outletsQ.error.message}`} onRetry={() => void outletsQ.refetch()} /> : null}
      {prefillQ.isError ? <ErrorState message={`Gagal memuat transaksi pilihan: ${prefillQ.error.message}`} onRetry={() => void prefillQ.refetch()} /> : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
        <div ref={leftRef}>
          <form id="gw-settle-form" onSubmit={handleSubmit} className="space-y-4">
            <SurfaceCard className="space-y-4 p-5">
              <h2 className="text-sm font-bold text-[var(--text)]">1. Identitas Pencairan Bank</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <CraftSelect
                  id="gw-provider"
                  label="Provider Gateway *"
                  value={provider}
                  onChange={(v) => { setProvider(v); setDirty(true); }}
                  options={[...PROVIDER_OPTIONS]}
                />
                <div className="space-y-1.5">
                  <label htmlFor="gw-payout-date" className="block text-xs font-semibold text-[var(--text)]">Tanggal Cair Bank *</label>
                  <CraftDateInput id="gw-payout-date" value={payoutDate} onChange={(v) => { setPayoutDate(v); setDirty(true); }} allowClear={false} required />
                </div>
                <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
                  <span>Referensi Mutasi Bank *</span>
                  <input
                    required
                    value={bankRef}
                    onChange={(e) => { setBankRef(e.target.value); setDirty(true); }}
                    placeholder="Mis. MT-PAYOUT-20270102-01"
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm font-normal"
                  />
                </label>
                <CraftSelect
                  id="gw-outlet"
                  label="Cabang (opsional)"
                  value={outletId}
                  onChange={(v) => { setOutletId(v); setDirty(true); }}
                  options={[{ value: "", label: "Semua Cabang / Pusat" }, ...outlets.map((o) => ({ value: o.id, label: o.name }))]}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="gw-net-received" className="text-xs font-semibold text-[var(--text)]">
                    Nominal Diterima Bersih di Rekening Bank (Rp) *
                  </label>
                  {lines.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => { setNetReceived(preview.expectedNet); setDirty(true); }}
                      className="cursor-pointer text-[11px] font-semibold text-[var(--primary)] hover:underline"
                    >
                      Samakan Ekspektasi ({formatIdr(preview.expectedNet)})
                    </button>
                  ) : null}
                </div>
                <FormattedNumberInput
                  id="gw-net-received"
                  value={netReceived}
                  onValueChange={(v) => { setNetReceived(v); setDirty(true); }}
                  allowDecimal
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-base font-bold tabular-nums"
                />
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--text)]">2. Baris Item Clearing ({lines.length})</h2>
                <div className="flex flex-wrap gap-2">
                  <ActionButton type="button" variant="secondary" onClick={() => setPickerOpen(true)} className="min-h-9 gap-1.5 text-xs">
                    <Search className="h-3.5 w-3.5" aria-hidden="true" /> Pilih Transaksi Online
                  </ActionButton>
                  <ActionButton type="button" variant="secondary" onClick={() => setCsvOpen(true)} className="min-h-9 gap-1.5 text-xs">
                    <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" /> Impor CSV
                  </ActionButton>
                  <ActionButton type="button" variant="secondary" onClick={() => { setLines((prev) => [makeManualLine(), ...prev]); setDirty(true); }} className="min-h-9 gap-1.5 text-xs">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Tambah Baris Manual
                  </ActionButton>
                </div>
              </div>

              {lines.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--text-muted)]">
                  Belum ada baris clearing. Pilih transaksi online belum cair, unggah CSV rekening koran, atau tambah baris manual.
                </p>
              ) : (
                <div className="space-y-3">
                  {lines.map((line) => (
                    <div key={line.key} className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {line.order_no ? (
                            <StatusBadge label={`Terhubung: ${line.order_no}`} tone="success" />
                          ) : (
                            <StatusBadge label="Manual / Penyesuaian" tone="neutral" />
                          )}
                          {line.provider_ref ? <span className="font-mono text-[10px] text-[var(--text-muted)]">{line.provider_ref}</span> : null}
                        </div>
                        <button
                          type="button"
                          aria-label="Hapus baris"
                          onClick={() => { setLines((prev) => prev.filter((x) => x.key !== line.key)); setDirty(true); }}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] hover:border-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-4">
                        <CraftSelect
                          id={`kind-${line.key}`}
                          label="Jenis"
                          value={line.item_kind}
                          onChange={(v) => updateLine(line.key, { item_kind: v as SettlementDraftItem["item_kind"] })}
                          options={[...ITEM_KIND_OPTIONS]}
                        />
                        <label className="space-y-1">
                          <span className="block font-semibold text-[var(--text-muted)]">Bruto (Rp)</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={line.gross_amount}
                            onChange={(e) => updateLine(line.key, { gross_amount: e.target.value })}
                            placeholder={line.item_kind === "REFUND" || line.item_kind === "CHARGEBACK" ? "-100000" : "100000"}
                            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="block font-semibold text-[var(--text-muted)]">Fee MDR (Rp)</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={line.fee_amount}
                            onChange={(e) => updateLine(line.key, { fee_amount: e.target.value })}
                            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="block font-semibold text-[var(--text-muted)]">PPN Fee (Rp)</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={line.ppn_fee_amount}
                            onChange={(e) => updateLine(line.key, { ppn_fee_amount: e.target.value })}
                            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums"
                          />
                        </label>
                      </div>
                      <input
                        value={line.memo}
                        onChange={(e) => updateLine(line.key, { memo: e.target.value })}
                        placeholder="Catatan baris (opsional)"
                        className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>

            <SurfaceCard className="space-y-3 p-5">
              <h2 className="text-sm font-bold text-[var(--text)]">3. Bukti Rekening Koran Privat (Opsional)</h2>
              <PrivateAssetUploadField
                auth={auth}
                uploadKind="CASH_RECEIPT"
                selectedAssetId={proofAssetId}
                valueLabel="Unggah Bukti Pencairan / Rekening Koran"
                disabled={saveMut.isPending}
                onSelected={(res) => { setProofAssetId(res.id); setDirty(true); }}
                onRemove={() => { setProofAssetId(null); setDirty(true); }}
                onError={(msg) => setFeedback({ kind: "error", text: msg })}
              />
            </SurfaceCard>
          </form>
        </div>

        <aside style={asideStyle} className={asideScrollCls}>
          <div ref={asideContentRef} className="space-y-4">
            <SurfaceCard className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--text)]">Ringkasan Kalkulasi</h3>
                <StatusBadge
                  label={preview.variance === "0" ? "Pas" : "Ada Selisih"}
                  tone={preview.variance === "0" ? "success" : "warning"}
                />
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Bruto (Net Refund)</dt><dd className="font-mono font-bold tabular-nums">{formatIdr(preview.grossTotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-[var(--text-muted)]">MDR + PPN Gateway</dt><dd className="font-mono tabular-nums text-[var(--warning-fg)]">− {formatIdr(preview.feeTotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Ekspektasi Bersih</dt><dd className="font-mono font-semibold tabular-nums">{formatIdr(preview.expectedNet)}</dd></div>
                <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Diterima Bank</dt><dd className="font-mono font-bold tabular-nums text-[var(--primary)]">{formatIdr(preview.netReceived)}</dd></div>
                <div className="flex justify-between border-t border-[var(--border)] pt-2 font-bold"><dt>Selisih Bank</dt><dd className={`font-mono tabular-nums ${preview.variance === "0" ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}`}>{formatIdr(preview.variance)}</dd></div>
              </dl>
              {preview.hasSignError ? (
                <p className="rounded-lg bg-[var(--danger-bg)] p-2 text-[11px] font-medium text-[var(--danger-fg)]">
                  Tanda nominal salah: Pembayaran &gt; 0, Refund/Chargeback &lt; 0, MDR/PPN ≥ 0.
                </p>
              ) : null}
              <ActionButton type="submit" form="gw-settle-form" disabled={!canSave || saveMut.isPending} className="w-full">
                {saveMut.isPending ? "Menyimpan..." : "Simpan Settlement"}
              </ActionButton>
            </SurfaceCard>

            <SurfaceCard className="space-y-2.5 p-4 text-xs">
              <h3 className="font-bold text-[var(--text)]">Pratinjau Jurnal Otomatis (Jika Cutover Aktif)</h3>
              {preview.journalLines.length < 2 ? (
                <p className="text-[11px] text-[var(--text-muted)]">Tambahkan baris clearing untuk melihat simulasi Debit / Kredit akun 1100, 1110, 6400, &amp; 6410.</p>
              ) : (
                <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                  {preview.journalLines.map((jl, i) => (
                    <div key={`${jl.accountCode}-${i}`} className="flex items-center justify-between gap-2 px-2.5 py-2 text-[11px]">
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-[var(--primary)]">{jl.accountCode}</span>{" "}
                        <span className="text-[var(--text-muted)]">{jl.label}</span>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums">
                        {jl.debit !== "0" ? <span className="text-[var(--success-fg)]">Dr {formatIdr(jl.debit)}</span> : <span className="text-[var(--info)]">Cr {formatIdr(jl.credit)}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          </div>
        </aside>
      </div>

      <UnsettledPickerModal
        auth={auth}
        open={pickerOpen}
        excludedPaymentIds={pickedOpIds}
        onClose={() => setPickerOpen(false)}
        onPick={(p) => {
          setLines((prev) => [fromUnsettled(p), ...prev]);
          setDirty(true);
        }}
      />
      <CsvImportModal
        auth={auth}
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        onApplyRows={applyCsvRows}
      />
    </div>
  );
}
