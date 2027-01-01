"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftDateInput,
  CraftSelect,
  ErrorState,
  FeedbackBanner,
  formatIdr,
  InfoTooltip,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { useFullscreen } from "@/hooks/useFullscreen";
import { usePayablesArPermissions } from "@/hooks/usePayablesArPermissions";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { listOutlets } from "@/lib/outlets-api";
import {
  checkReceivableInvoiceNo,
  createReceivableV2,
} from "@/lib/payables-ar-api";
import { describeCashPnlImpact } from "@/lib/payables-ar-utils";
import { listPosCustomers } from "@/lib/pos-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { FeedbackState } from "@/features/inventory/inventory-labels";

export function ReceivableFormPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const { isFullscreen, toggleFullscreen } = useFullscreen({ nativeOnly: true, exitOnUnmount: false });
  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight();

  const [customerId, setCustomerId] = useState("");
  const [outletId, setOutletId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const perms = usePayablesArPermissions(auth);
  const { todayIso } = useTenantTimezone(auth);

  useUnsavedChangesGuard(dirty);

  const customersQ = useQuery({
    queryKey: ["ar-form", "customers", activeTenantId],
    queryFn: () => listPosCustomers(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const outletsQ = useQuery({
    queryKey: ["ar-form", "outlets", activeTenantId],
    queryFn: () => listOutlets(auth, { page: 1, per_page: 100 }),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const checkQ = useQuery({
    queryKey: ["ar-form", "check-inv", activeTenantId, invoiceNo],
    queryFn: () => checkReceivableInvoiceNo(invoiceNo),
    enabled: Boolean(accessToken && activeTenantId),
  });

  useEffect(() => {
    if (!dueDate && todayIso) {
      const dt = new Date(`${todayIso}T00:00:00Z`);
      dt.setUTCDate(dt.getUTCDate() + 14);
      setDueDate(dt.toISOString().slice(0, 10));
    }
  }, [todayIso, dueDate]);

  useEffect(() => {
    if (!invoiceNo && checkQ.data?.data?.suggested_invoice_no) {
      setInvoiceNo(checkQ.data.data.suggested_invoice_no);
    }
  }, [invoiceNo, checkQ.data?.data?.suggested_invoice_no]);

  const customers = customersQ.data?.data ?? [];
  const outlets = outletsQ.data?.data ?? [];
  const selectedCustomer = customers.find((c) => c.id === customerId);
  const invAvail = checkQ.data?.data?.is_available;
  const impact = describeCashPnlImpact("AR");

  const saveMut = useMutation({
    mutationFn: () =>
      createReceivableV2({
        customer_id: customerId,
        outlet_id: outletId || null,
        invoice_no: invoiceNo.trim().toUpperCase(),
        due_date: dueDate,
        total_amount: totalAmount.trim(),
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ["payables-ar"] });
      void qc.invalidateQueries({ queryKey: ["fin-recon", "receivables"] });
      router.push("/finance/payables-ar");
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membuat invoice piutang." }),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!customerId || !invoiceNo.trim() || !dueDate || Number(totalAmount) <= 0) {
      setFeedback({ kind: "error", text: "Pelanggan, nomor invoice, jatuh tempo, dan nominal > 0 wajib diisi." });
      return;
    }
    if (invAvail === false) {
      setFeedback({ kind: "error", text: "Nomor invoice sudah digunakan. Klik 'Saran Unik' untuk memakai nomor berikutnya." });
      return;
    }
    saveMut.mutate();
  }

  const canSave = Boolean(customerId && invoiceNo.trim() && dueDate && Number(totalAmount) > 0 && invAvail !== false && perms.canManageReceivables);

  return (
    <div className="space-y-4">
      <CatalogStickyBar
        backHref="/finance/payables-ar"
        backLabel="Kembali ke Utang & Piutang"
        title="Buat Invoice Piutang B2B"
        formId="ar-create-form"
        saveLabel="Terbitkan Invoice"
        isSaving={saveMut.isPending}
        canSave={canSave}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {customersQ.isError ? <ErrorState message={`Gagal memuat pelanggan: ${customersQ.error.message}`} onRetry={() => void customersQ.refetch()} /> : null}
      {outletsQ.isError ? <ErrorState message={`Gagal memuat cabang: ${outletsQ.error.message}`} onRetry={() => void outletsQ.refetch()} /> : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div ref={leftRef}>
          <form id="ar-create-form" onSubmit={handleSubmit} className="space-y-4">
          <SurfaceCard className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--text)]">1. Identitas Invoice &amp; Klien B2B</h2>
              <StatusBadge label="OPEN" tone="warning" dot />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="ar-inv-no" className="flex items-center gap-1 text-xs font-semibold text-[var(--text)]">
                    Nomor Invoice *
                    <InfoTooltip title="Validasi Unik" content="Nomor invoice diperiksa langsung ke database tenant untuk mencegah duplikasi." />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = checkQ.data?.data?.suggested_invoice_no;
                      if (next) { setInvoiceNo(next); setDirty(true); }
                    }}
                    className="cursor-pointer text-[11px] font-semibold text-[var(--primary)] hover:underline"
                  >
                    Saran Unik
                  </button>
                </div>
                <input
                  id="ar-inv-no"
                  required
                  value={invoiceNo}
                  onChange={(e) => { setInvoiceNo(e.target.value.toUpperCase()); setDirty(true); }}
                  placeholder="INV-B2B-202701-001"
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm"
                />
                {invoiceNo.trim() ? (
                  <p className={`text-[11px] font-medium ${invAvail === false ? "text-[var(--danger-fg)]" : invAvail === true ? "text-[var(--success-fg)]" : "text-[var(--text-muted)]"}`}>
                    {invAvail === false ? "Nomor sudah terpakai." : invAvail === true ? "Nomor tersedia & unik." : "Memeriksa keunikan..."}
                  </p>
                ) : null}
              </div>

              <CraftSelect
                id="ar-customer"
                label="Pelanggan B2B *"
                value={customerId}
                onChange={(v) => { setCustomerId(v); setDirty(true); }}
                placeholder="Pilih pelanggan..."
                options={customers.map((c) => ({ value: c.id, label: c.display_name }))}
              />

              <CraftSelect
                id="ar-outlet"
                label="Cabang Penerbit (opsional)"
                value={outletId}
                onChange={(v) => { setOutletId(v); setDirty(true); }}
                options={[{ value: "", label: "Tingkat Pusat / Semua Cabang" }, ...outlets.map((o) => ({ value: o.id, label: o.name }))]}
              />

              <div className="space-y-1.5">
                <label htmlFor="ar-due-date" className="block text-xs font-semibold text-[var(--text)]">
                  Tanggal Jatuh Tempo *
                </label>
                <CraftDateInput
                  id="ar-due-date"
                  ariaLabel="Tanggal Jatuh Tempo"
                  value={dueDate}
                  onChange={(v) => { setDueDate(v); setDirty(true); }}
                  allowClear={false}
                  required
                />
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4 p-5">
            <h2 className="text-sm font-bold text-[var(--text)]">2. Nilai Tagihan &amp; Catatan</h2>
            <div className="space-y-1.5">
              <label htmlFor="ar-total" className="block text-xs font-semibold text-[var(--text)]">
                Total Nominal Piutang (Rp) *
              </label>
              <FormattedNumberInput
                id="ar-total"
                value={totalAmount}
                onValueChange={(v) => { setTotalAmount(v); setDirty(true); }}
                allowDecimal
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-base font-bold tabular-nums"
              />
            </div>
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Catatan / Termin Pembayaran</span>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => { setNotes(e.target.value); setDirty(true); }}
                placeholder="Mis. Pasokan mingguan croissant 100 pcs, transfer tempo 14 hari..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-normal"
              />
            </label>
          </SurfaceCard>
          </form>
        </div>

        <aside style={asideStyle} className={asideScrollCls}>
          <div ref={asideContentRef} className="space-y-4">
            <SurfaceCard className="space-y-3 p-4">
              <h3 className="text-sm font-bold text-[var(--text)]">Ringkasan Invoice</h3>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">No. Invoice</dt><dd className="font-mono font-bold text-[var(--primary)]">{invoiceNo || "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Klien</dt><dd className="truncate font-semibold text-[var(--text)]">{selectedCustomer?.display_name ?? "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Jatuh Tempo</dt><dd className="font-mono tabular-nums text-[var(--text)]">{dueDate || "—"}</dd></div>
                <div className="flex justify-between gap-2 border-t border-[var(--border)] pt-2 text-sm font-bold"><dt>Total Tagihan</dt><dd className="font-mono tabular-nums text-[var(--primary)]">{formatIdr(totalAmount || "0")}</dd></div>
              </dl>
              <ActionButton type="submit" form="ar-create-form" disabled={!canSave || saveMut.isPending} className="w-full">
                {saveMut.isPending ? "Menerbitkan..." : "Terbitkan Invoice B2B"}
              </ActionButton>
            </SurfaceCard>

            <SurfaceCard className="space-y-2 p-4 text-[11px] text-[var(--text-muted)]">
              <h3 className="text-xs font-bold text-[var(--text)]">Dampak Kas &amp; Akuntansi</h3>
              <p><strong className="text-[var(--text)]">Saat Diterbitkan:</strong> Belum menambah saldo kas bisnis. Jika mode GL FULL &amp; cutover aktif, jurnal otomatis Dr 1200 / Cr 4100 diposting.</p>
              <p><strong className="text-[var(--text)]">Saat Dibayar:</strong> {impact.cashImpact}. {impact.pnlImpact}</p>
            </SurfaceCard>
          </div>
        </aside>
      </div>
    </div>
  );
}
