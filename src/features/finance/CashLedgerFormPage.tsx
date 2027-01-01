"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CraftSingleImageUpload } from "@craftelist/ui/media";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  FeedbackBanner,
  FileText,
  formatIdr,
  InfoTooltip,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { useFinancePermissions } from "@/hooks/useFinancePermissions";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import {
  CASH_ENTRY_RULES,
  describePnlImpact,
  ENTRY_KIND_DESCRIPTIONS,
  formatCashOccurredInputValue,
  getEntryKindLabel,
  getManualKindsForAllocation,
  localDateTimeToIsoUtc,
  type CashEntryKindCode,
} from "@/lib/cash-ledger-utils";
import { createCashLedgerEntry, uploadCashReceiptToStorage } from "@/lib/f7-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { ExpenseCategoryOption } from "./CashLedgerFilterBar";

interface OutletOption {
  id: string;
  name: string;
  code: string;
}

const RECEIPT_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function CashLedgerFormPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = useMemo(
    () => (accessToken && activeTenantId ? { token: accessToken, tenantId: activeTenantId } : null),
    [accessToken, activeTenantId],
  );
  const perms = useFinancePermissions(auth ?? { token: "", tenantId: "" });
  const isOwner = perms.isOwner || activeRole === "OWNER";

  // SP-07: allocation starts strictly empty — NO silent default.
  const [allocation, setAllocation] = useState<"" | "BISNIS" | "PRIBADI">("");
  const [entryKind, setEntryKind] = useState<CashEntryKindCode | "">("");
  const [outletId, setOutletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [occurredLocal, setOccurredLocal] = useState(() => formatCashOccurredInputValue());
  const [notes, setNotes] = useState("");
  const [proofAssetId, setProofAssetId] = useState<string | null>(null);
  const [proofFileName, setProofFileName] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [idemKey, setIdemKey] = useState(() => `cash-${crypto.randomUUID()}`);

  useUnsavedChangesGuard(dirty);

  const outletsQ = useQuery({
    queryKey: ["finance", "cash-outlets", activeTenantId],
    queryFn: () => tenantRequest<OutletOption[]>("/outlets?page=1&per_page=100", { method: "GET" }, auth!),
    enabled: Boolean(auth),
  });
  const categoriesQ = useQuery({
    queryKey: ["finance", "expense-categories", activeTenantId],
    queryFn: () =>
      tenantRequest<ExpenseCategoryOption[]>("/masters/expense-categories?page=1&per_page=100", { method: "GET" }, auth!),
    enabled: Boolean(auth),
  });

  const allowedOutlets = useMemo(() => {
    const all = outletsQ.data?.data ?? [];
    if (isOwner || perms.role === "FINANCE_ADMIN" || !perms.assignedOutletIds.length) return all;
    return all.filter((o) => perms.assignedOutletIds.includes(o.id));
  }, [outletsQ.data, isOwner, perms.role, perms.assignedOutletIds]);

  const matchingCategories = useMemo(() => {
    const all = categoriesQ.data?.data ?? [];
    if (!allocation) return [];
    return all.filter((c) => c.default_allocation === allocation);
  }, [categoriesQ.data, allocation]);

  const availableKinds = useMemo(() => getManualKindsForAllocation(allocation), [allocation]);
  const derivedDir = entryKind ? CASH_ENTRY_RULES[entryKind].direction : null;
  const pnlImpact = describePnlImpact(allocation, entryKind);

  useEffect(() => {
    if (allocation && Number(amount) > 0) setGuideOpen(false);
  }, [allocation, amount]);

  function handleSelectAllocation(next: "BISNIS" | "PRIBADI") {
    setAllocation(next);
    setCategoryId("");
    setDirty(true);
    const nextKinds = getManualKindsForAllocation(next);
    setEntryKind(nextKinds[0] ?? "");
  }

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!allocation || !entryKind || !derivedDir) {
        throw new Error("Alokasi dan jenis entri kas wajib dipilih.");
      }
      return createCashLedgerEntry(
        {
          outlet_id: outletId || null,
          expense_category_id: categoryId || null,
          allocation,
          direction: derivedDir,
          entry_kind: entryKind,
          amount: amount.trim(),
          occurred_at: localDateTimeToIsoUtc(occurredLocal),
          notes: notes.trim() || null,
          proof_asset_id: proofAssetId,
        },
        idemKey,
        auth!,
      );
    },
    onSuccess: () => {
      setDirty(false);
      setIdemKey(`cash-${crypto.randomUUID()}`);
      void qc.invalidateQueries({ queryKey: ["finance"] });
      router.push("/finance/ledger");
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan entri buku kas." });
    },
  });

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    if (!allocation) {
      setFeedback({ kind: "error", text: "Alokasi kas wajib dipilih: Kas Bisnis atau Kas Pribadi (SP-07)." });
      return;
    }
    if (!entryKind) {
      setFeedback({ kind: "error", text: "Jenis entri kas wajib dipilih." });
      return;
    }
    if (!isOwner && perms.role !== "FINANCE_ADMIN" && !outletId) {
      setFeedback({ kind: "error", text: "Admin Outlet wajib memilih cabang penugasan." });
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setFeedback({ kind: "error", text: "Nominal kas wajib lebih besar dari Rp 0." });
      return;
    }
    saveMut.mutate();
  }

  return (
    <div
      ref={scrollRef}
      className={isFullscreen ? "min-h-screen space-y-4 bg-[var(--canvas)] p-4 sm:p-5" : "space-y-5"}
    >
      <CatalogStickyBar
        backHref="/finance/ledger"
        backLabel="Kembali ke Buku Kas"
        title="Catat Arus Kas Baru"
        subtitle="Pilih alokasi eksplisit (BISNIS atau PRIBADI), lampirkan bukti struk privat bila ada, & tinjau dampaknya terhadap Laba Rugi."
        badgeLabel="Append-Only"
        badgeTone="info"
        isDirty={dirty}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        saveLabel="Simpan Entri Kas"
        isSaving={saveMut.isPending}
        canSave={perms.canManageLedger}
        formId="cash-ledger-create-form"
        scrollContainerRef={isFullscreen ? scrollRef : undefined}
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {outletsQ.isError ? <ErrorState message={`Gagal memuat daftar cabang: ${outletsQ.error.message}`} onRetry={() => void outletsQ.refetch()} /> : null}
      {categoriesQ.isError ? <ErrorState message={`Gagal memuat kategori biaya: ${categoriesQ.error.message}`} onRetry={() => void categoriesQ.refetch()} /> : null}

      <form
        id="cash-ledger-create-form"
        onSubmit={handleSubmit}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]"
      >
        <div ref={leftRef} className="space-y-4">
          <SurfaceCard className="space-y-4 p-5">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
                1. Alokasi Dompet (Wajib — SP-07)
                <InfoTooltip
                  title="Pemisahan Kas Wajib"
                  content="Sistem melarang default otomatis agar uang rumah tangga pemilik tidak pernah tercampur ke Laporan Laba Rugi usaha."
                />
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Tentukan apakah transaksi ini milik operasional usaha atau pribadi pemilik.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Pilih Alokasi Dompet">
              <button
                type="button"
                role="radio"
                aria-checked={allocation === "BISNIS"}
                onClick={() => handleSelectAllocation("BISNIS")}
                className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                  allocation === "BISNIS"
                    ? "border-[var(--success)] bg-[var(--success-bg)]/50 ring-2 ring-[var(--success)]/30"
                    : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--text)]">Kas Bisnis</span>
                  <StatusBadge label="Operasional" tone="success" />
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Beban usaha, setoran modal, atau titipan DP Pre-Order manual.
                </p>
              </button>

              {isOwner ? (
                <button
                  type="button"
                  role="radio"
                  aria-checked={allocation === "PRIBADI"}
                  onClick={() => handleSelectAllocation("PRIBADI")}
                  className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                    allocation === "PRIBADI"
                      ? "border-[var(--text-muted)] bg-[var(--surface-elevated)] ring-2 ring-[var(--border)]"
                      : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[var(--text)]">Kas Pribadi</span>
                    <StatusBadge label="Di Luar P&L" tone="neutral" />
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Prive / keperluan pribadi pemilik. Terisolasi penuh dari Laba Rugi.
                  </p>
                </button>
              ) : (
                <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/30 p-4 text-xs text-[var(--text-muted)]">
                  <strong className="text-[var(--text)]">Kas Pribadi</strong> terkunci eksklusif untuk akun <strong>OWNER</strong>.
                </div>
              )}
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4 p-5">
            <h2 className="text-sm font-bold text-[var(--text)]">2. Detail Transaksi &amp; Nominal</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="cash-form-kind" className="block text-xs font-semibold text-[var(--text)]">
                  Jenis Entri Kas *
                </label>
                <CraftSelect
                  id="cash-form-kind"
                  value={entryKind}
                  placeholder={allocation ? "Pilih jenis entri..." : "Pilih alokasi dulu"}
                  onChange={(v) => { setEntryKind(v as CashEntryKindCode); setDirty(true); }}
                  options={availableKinds.map((k) => ({
                    value: k,
                    label: `${getEntryKindLabel(k)} (${CASH_ENTRY_RULES[k].direction === "IN" ? "Masuk" : "Keluar"})`,
                  }))}
                />
                {entryKind ? (
                  <p className="text-[11px] text-[var(--text-muted)]">{ENTRY_KIND_DESCRIPTIONS[entryKind]}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cash-form-amount" className="block text-xs font-semibold text-[var(--text)]">
                  Nominal (Rp) *
                </label>
                <FormattedNumberInput
                  id="cash-form-amount"
                  value={amount}
                  allowDecimal={false}
                  placeholder="0"
                  onValueChange={(raw) => { setAmount(raw); setDirty(true); }}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm font-bold tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cash-form-outlet" className="block text-xs font-semibold text-[var(--text)]">
                  Cabang / Outlet {isOwner || perms.role === "FINANCE_ADMIN" ? "(Opsional)" : "*"}
                </label>
                <CraftSelect
                  id="cash-form-outlet"
                  value={outletId}
                  placeholder={isOwner || perms.role === "FINANCE_ADMIN" ? "Tingkat Pusat (Semua Cabang)" : "Pilih cabang penugasan..."}
                  onChange={(v) => { setOutletId(v); setDirty(true); }}
                  options={[
                    ...(isOwner || perms.role === "FINANCE_ADMIN"
                      ? [{ value: "", label: "Tingkat Pusat (Semua Cabang)" }]
                      : []),
                    ...allowedOutlets.map((o) => ({ value: o.id, label: `${o.name} (${o.code})` })),
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="cash-form-cat" className="text-xs font-semibold text-[var(--text)]">
                    Kategori Biaya
                  </label>
                  <Link href="/masters?tab=expense-categories" className="text-[11px] font-semibold text-[var(--primary)] hover:underline">
                    Kelola Master ↗
                  </Link>
                </div>
                <CraftSelect
                  id="cash-form-cat"
                  value={categoryId}
                  placeholder={allocation ? "Tanpa kategori (opsional)" : "Pilih alokasi dulu"}
                  onChange={(v) => { setCategoryId(v); setDirty(true); }}
                  options={[
                    { value: "", label: "Tanpa kategori" },
                    ...matchingCategories.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` })),
                  ]}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="cash-form-occurred" className="block text-xs font-semibold text-[var(--text)]">
                  Tanggal &amp; Waktu Kejadian (WIB) *
                </label>
                <input
                  id="cash-form-occurred"
                  type="datetime-local"
                  value={occurredLocal}
                  onChange={(e) => { setOccurredLocal(e.target.value); setDirty(true); }}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none sm:w-72"
                />
              </div>
            </div>

            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Catatan Transaksi</span>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => { setNotes(e.target.value); setDirty(true); }}
                placeholder="Mis. Isi ulang gas elpiji 12kg oven produksi utama"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
              />
            </label>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[var(--text)]">
                Lampiran Bukti Struk / Kwitansi Privat (Opsional · @incodiy/cavadia)
              </span>
              {proofAssetId ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--success)]/40 bg-[var(--success-bg)]/35 px-3.5 py-2.5 text-xs">
                  <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-[var(--text)]">
                    <FileText className="h-4 w-4 shrink-0 text-[var(--success-fg)]" aria-hidden="true" />
                    <span className="truncate">{proofFileName ?? "Bukti struk terunggah"}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => { setProofAssetId(null); setProofFileName(null); }}
                    className="cursor-pointer font-semibold text-[var(--danger-fg)] hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              ) : (
                <CraftSingleImageUpload
                  visibility="private_assets"
                  valueLabel="Bukti Struk Kas"
                  helperText="Format JPEG, PNG, WebP, atau PDF."
                  maxFileSizeMB={5}
                  allowedMimeTypes={RECEIPT_MIMES}
                  stripExif={false}
                  optimizeWebP={false}
                  enableImageStudio={false}
                  disabled={!auth || saveMut.isPending}
                  onUpload={async (file) => {
                    const res = await uploadCashReceiptToStorage(file, auth!);
                    return { id: res.assetId, url: "", title: file.name, mimeType: file.type, sizeBytes: file.size };
                  }}
                  onUploaded={(res) => {
                    setProofAssetId(res.id);
                    setProofFileName(res.title ?? "Bukti struk terunggah");
                    setDirty(true);
                  }}
                />
              )}
            </div>
          </SurfaceCard>
        </div>

        <aside style={asideStyle} className={`lg:sticky lg:top-20 ${asideScrollCls}`}>
          <div ref={asideContentRef} className="space-y-4">
          <SurfaceCard className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                Pratinjau Dampak Laporan
              </h2>
              <StatusBadge label={pnlImpact.badge} tone={pnlImpact.tone} dot />
            </div>
            <p className="font-mono text-2xl font-bold tabular-nums text-[var(--text)]">
              {derivedDir === "IN" ? "+" : derivedDir === "OUT" ? "-" : ""}{" "}
              {Number(amount) > 0 ? formatIdr(amount) : "Rp 0"}
            </p>
            <div className="space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
              <p className="font-bold text-[var(--text)]">{pnlImpact.heading}</p>
              <p className="text-[var(--text-muted)]">{pnlImpact.description}</p>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-muted)]">Jenis</span>
                <span className="font-semibold text-[var(--text)]">{entryKind ? getEntryKindLabel(entryKind) : "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-muted)]">Arah</span>
                <span className="font-semibold text-[var(--text)]">
                  {derivedDir === "IN" ? "Kas Masuk" : derivedDir === "OUT" ? "Kas Keluar" : "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-muted)]">Idempotency Key</span>
                <span className="max-w-[160px] truncate font-mono text-[10px] text-[var(--text-muted)]">{idemKey}</span>
              </div>
            </div>
            <ActionButton
              type="submit"
              disabled={saveMut.isPending || !perms.canManageLedger}
              className="min-h-10 w-full text-xs"
            >
              {saveMut.isPending ? "Menyimpan..." : "Simpan Entri Kas"}
            </ActionButton>
            <Link
              href="/finance/ledger"
              className="flex min-h-9 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              Batal
            </Link>
          </SurfaceCard>

          <SurfaceCard className="p-4">
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between text-xs font-bold text-[var(--text)]"
            >
              <span>Panduan Anti Double-Counting</span>
              <span className="text-[var(--text-muted)]">{guideOpen ? "Tutup" : "Buka"}</span>
            </button>
            {guideOpen ? (
              <ul className="mt-2.5 space-y-1.5 text-[11px] text-[var(--text-muted)]">
                <li>• Pembayaran supplier dicatat lewat <strong>Pembelian &amp; Utang Supplier</strong>.</li>
                <li>• Pembelian mesin/aset dicatat lewat <strong>CapEx &amp; ROI</strong>.</li>
                <li>• Gaji &amp; kasbon dicatat otomatis lewat <strong>Kasbon &amp; Payroll</strong>.</li>
                <li>• Koreksi baris kas dilakukan via <strong>Balik Entri (Append-Only)</strong>, tidak bisa dihapus.</li>
              </ul>
            ) : null}
          </SurfaceCard>
          </div>
        </aside>
      </form>
    </div>
  );
}
