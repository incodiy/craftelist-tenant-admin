"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CraftSingleImageUpload } from "@craftelist/ui/media";
import {
  ActionButton,
  CraftDateInput,
  CraftSelect,
  ErrorState,
  formatIdr,
  InfoTooltip,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import {
  checkCapexCode,
  createCapexAsset,
  getCapexDetail,
  listCapexCategories,
  updateCapexAsset,
  uploadCapexProofToStorage,
} from "@/lib/capex-api";
import {
  computeAutoSalvage,
  computeMonthlyStraightLinePreview,
  stripDecimalZeros,
  suggestCodePrefix,
} from "@/lib/capex-utils";
import { makeIdemKey } from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { FinancePageShell } from "./FinanceSubNav";

interface OutletOpt {
  id: string;
  name: string;
}

export function CapexFormPage({ capexId }: { capexId?: string }) {
  const isEdit = Boolean(capexId);
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const { todayIso } = useTenantTimezone(auth);
  const pinnedIdemKey = useRef<string>(makeIdemKey("capex"));

  const [name, setName] = useState("");
  const [assetCode, setAssetCode] = useState("");
  const [codeStatus, setCodeStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [outletId, setOutletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [warrantyUntil, setWarrantyUntil] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [depStartDate, setDepStartDate] = useState("");
  const [acquisitionCost, setAcquisitionCost] = useState("");
  const [salvageValue, setSalvageValue] = useState("0");
  const [usefulLife, setUsefulLife] = useState("36");
  const [targetMonths, setTargetMonths] = useState("12");
  const [notes, setNotes] = useState("");
  const [recordCashOut, setRecordCashOut] = useState(true);
  const [proofAssetId, setProofAssetId] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  useEffect(() => {
    if (!isEdit && !purchaseDate && todayIso) setPurchaseDate(todayIso);
  }, [isEdit, purchaseDate, todayIso]);

  useUnsavedChangesGuard(dirty);
  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(
    `${isEdit}-${prefilled}-${acquisitionCost}-${salvageValue}-${usefulLife}`,
  );

  const outletsQ = useQuery({
    queryKey: ["finance", "capex-outlets", activeTenantId],
    queryFn: () => tenantRequest<OutletOpt[]>("/outlets?per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const catQ = useQuery({
    queryKey: ["finance", "capex-categories", activeTenantId],
    queryFn: () => listCapexCategories(auth, false),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const detailQ = useQuery({
    queryKey: ["finance", "capex-detail", activeTenantId, capexId],
    queryFn: () => getCapexDetail(auth, capexId!),
    enabled: Boolean(accessToken && activeTenantId && isEdit && capexId),
  });

  const existing = detailQ.data?.data ?? null;
  const costLocked = Boolean(existing && (existing.has_depreciation_runs || existing.cash_ledger_entry_id));
  const depLocked = Boolean(existing && existing.has_depreciation_runs);

  useEffect(() => {
    if (isEdit && existing && !prefilled) {
      setName(existing.name);
      setAssetCode(existing.asset_code ?? "");
      setOutletId(existing.outlet_id ?? "");
      setCategoryId(existing.category_id ?? "");
      setSerialNumber(existing.serial_number ?? "");
      setVendorName(existing.vendor_name ?? "");
      setWarrantyUntil(existing.warranty_until ?? "");
      setPurchaseDate(existing.purchase_date);
      setDepStartDate(existing.depreciation_start_date ?? "");
      setAcquisitionCost(stripDecimalZeros(existing.acquisition_cost));
      setSalvageValue(stripDecimalZeros(existing.salvage_value));
      setUsefulLife(existing.useful_life_months ? String(existing.useful_life_months) : "");
      setTargetMonths(existing.target_payback_months ? String(existing.target_payback_months) : "");
      setNotes(existing.notes ?? "");
      setProofAssetId(existing.proof_asset_id ?? null);
      setPrefilled(true);
    }
  }, [isEdit, existing, prefilled]);

  const categories = catQ.data?.data ?? [];
  const handleCategoryChange = (nextId: string) => {
    setDirty(true);
    setCategoryId(nextId);
    if (!isEdit && !depLocked) {
      const cat = categories.find((c) => c.id === nextId);
      if (cat) {
        if (cat.default_useful_life_months) setUsefulLife(String(cat.default_useful_life_months));
        setSalvageValue(computeAutoSalvage(acquisitionCost, cat.default_salvage_pct));
      }
    }
  };

  async function handleSuggestOrCheckCode(checkOnly: boolean) {
    try {
      const cat = categories.find((c) => c.id === categoryId);
      const prefix = suggestCodePrefix(cat?.code, name);
      const res = await checkCapexCode(auth, {
        code: checkOnly ? assetCode : undefined,
        prefix,
        exclude_id: capexId,
      });
      if (checkOnly && assetCode.trim()) {
        setCodeStatus({
          ok: res.data.available,
          text: res.data.available
            ? `Kode ${res.data.code} tersedia.`
            : `Sudah dipakai. Saran: ${res.data.suggested_code}`,
        });
      } else {
        setAssetCode(res.data.suggested_code);
        setDirty(true);
        setCodeStatus({ ok: true, text: `Saran kode unik: ${res.data.suggested_code}` });
      }
    } catch (e) {
      setCodeStatus({ ok: false, text: e instanceof Error ? e.message : "Gagal memeriksa kode aset." });
    }
  }

  async function handleProofUpload(file: File) {
    setUploadingProof(true);
    try {
      const id = await uploadCapexProofToStorage(auth, file);
      return { id, url: "", title: file.name, mimeType: file.type, sizeBytes: file.size };
    } finally {
      setUploadingProof(false);
    }
  }

  const saveMut = useMutation({
    mutationFn: () =>
      isEdit && capexId
        ? updateCapexAsset(auth, capexId, {
            outlet_id: outletId || undefined,
            clear_outlet: !outletId,
            category_id: categoryId || undefined,
            clear_category: !categoryId,
            asset_code: assetCode.trim() || undefined,
            clear_asset_code: !assetCode.trim(),
            name: name.trim(),
            serial_number: serialNumber.trim() || undefined,
            clear_serial_number: !serialNumber.trim(),
            vendor_name: vendorName.trim() || undefined,
            clear_vendor_name: !vendorName.trim(),
            warranty_until: warrantyUntil || undefined,
            clear_warranty_until: !warrantyUntil,
            purchase_date: costLocked ? undefined : purchaseDate,
            acquisition_cost: costLocked ? undefined : acquisitionCost.trim(),
            salvage_value: depLocked ? undefined : (salvageValue.trim() || "0"),
            useful_life_months: depLocked ? undefined : (usefulLife.trim() ? Number(usefulLife) : undefined),
            clear_useful_life_months: !depLocked && !usefulLife.trim(),
            depreciation_start_date: depLocked ? undefined : (depStartDate || undefined),
            clear_depreciation_start_date: !depLocked && !depStartDate,
            target_payback_months: targetMonths.trim() ? Number(targetMonths) : undefined,
            clear_target_payback_months: !targetMonths.trim(),
            notes: notes.trim() || undefined,
            clear_notes: !notes.trim(),
            proof_asset_id: proofAssetId || undefined,
            clear_proof_asset: !proofAssetId,
          })
        : createCapexAsset(
            auth,
            {
              outlet_id: outletId || null,
              category_id: categoryId || null,
              asset_code: assetCode.trim() || null,
              name: name.trim(),
              serial_number: serialNumber.trim() || null,
              vendor_name: vendorName.trim() || null,
              warranty_until: warrantyUntil || null,
              purchase_date: purchaseDate,
              acquisition_cost: acquisitionCost.trim(),
              salvage_value: salvageValue.trim() || "0",
              useful_life_months: usefulLife.trim() ? Number(usefulLife) : null,
              depreciation_start_date: depStartDate || null,
              target_payback_months: targetMonths.trim() ? Number(targetMonths) : null,
              notes: notes.trim() || null,
              proof_asset_id: proofAssetId,
              record_cash_out: recordCashOut,
            },
            pinnedIdemKey.current,
          ),
    onSuccess: () => {
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
      void qc.invalidateQueries({ queryKey: ["finance", "capex-summary"] });
      void qc.invalidateQueries({ queryKey: ["finance", "cash-ledger"] });
      router.push("/finance/capex?tab=assets");
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan aset CapEx." }),
  });

  const depPreview = computeMonthlyStraightLinePreview(acquisitionCost, salvageValue, usefulLife);
  const estMonthlyRoi = Number(acquisitionCost) > 0 && Number(targetMonths) > 0 ? Number(acquisitionCost) / Number(targetMonths) : 0;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim() || Number(acquisitionCost) <= 0) {
      setFeedback({ kind: "error", text: "Nama aset dan nilai akuisisi (> 0) wajib diisi." });
      return;
    }
    if (!depPreview.valid && depPreview.error) {
      setFeedback({ kind: "error", text: depPreview.error });
      return;
    }
    saveMut.mutate();
  };

  const zeroSelect = { onFocus: (e: React.FocusEvent<HTMLInputElement>) => { if (Number(e.currentTarget.value) <= 0) e.currentTarget.select(); } };
  const inputCls = "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none disabled:opacity-60";

  return (
    <FinancePageShell
      title={isEdit ? "Edit Aset CapEx" : "Catat Investasi CapEx"}
      subtitle="Data aset, penyusutan garis lurus, dan bukti pembelian dikelola terpadu secara server-authoritative."
      action={
        <Link href="/finance/capex?tab=assets" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]">
          ← Kembali ke CapEx
        </Link>
      }
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {outletsQ.isError ? <ErrorState message={outletsQ.error.message} onRetry={() => void outletsQ.refetch()} /> : null}
      {catQ.isError ? <ErrorState message={catQ.error.message} onRetry={() => void catQ.refetch()} /> : null}
      {isEdit && detailQ.isLoading ? (
        <SkeletonBlock className="h-64 w-full" />
      ) : isEdit && detailQ.isError ? (
        <ErrorState message={detailQ.error.message} onRetry={() => void detailQ.refetch()} />
      ) : (
        <form onSubmit={onSubmit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
          <div ref={leftRef} className="space-y-4">
            <SurfaceCard className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">1. Identitas &amp; Lokasi Aset</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-semibold sm:col-span-2">
                  <span>Nama Aset / Mesin *</span>
                  <input required value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} placeholder="Contoh: Oven Deck Gas 2 Loyang" className={inputCls} />
                </label>
                <div className="space-y-1.5 text-xs font-semibold">
                  <span className="flex items-center gap-1">Kode Aset (Unik) <InfoTooltip title="Kode Inventaris Aset" content="Opsional namun disarankan unik untuk audit fisik. Klik Saran untuk membuat kode otomatis." /></span>
                  <div className="flex gap-1.5">
                    <input value={assetCode} onChange={(e) => { setAssetCode(e.target.value.toUpperCase()); setDirty(true); setCodeStatus(null); }} placeholder="CPX-017" className={`${inputCls} font-mono`} />
                    <ActionButton type="button" variant="secondary" onClick={() => void handleSuggestOrCheckCode(false)}>Saran</ActionButton>
                    <ActionButton type="button" variant="secondary" onClick={() => void handleSuggestOrCheckCode(true)}>Cek</ActionButton>
                  </div>
                  {codeStatus ? <p className={`text-[11px] font-medium ${codeStatus.ok ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}`}>{codeStatus.text}</p> : null}
                </div>
                <CraftSelect
                  id="capex-category"
                  label="Kategori Aset"
                  value={categoryId}
                  onChange={handleCategoryChange}
                  placeholder="Pilih kategori..."
                  options={[{ value: "", label: "Tanpa Kategori" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
                />
                <CraftSelect
                  id="capex-outlet"
                  label="Outlet Penempatan"
                  value={outletId}
                  onChange={(v) => { setOutletId(v); setDirty(true); }}
                  placeholder="Lintas Outlet / HQ"
                  options={[{ value: "", label: "Lintas Outlet / HQ" }, ...(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name }))]}
                />
                <label className="space-y-1.5 text-xs font-semibold">
                  <span>Vendor / Toko Pembelian</span>
                  <input value={vendorName} onChange={(e) => { setVendorName(e.target.value); setDirty(true); }} placeholder="Opsional" className={inputCls} />
                </label>
                <label className="space-y-1.5 text-xs font-semibold">
                  <span>Nomor Seri</span>
                  <input value={serialNumber} onChange={(e) => { setSerialNumber(e.target.value); setDirty(true); }} placeholder="Opsional" className={`${inputCls} font-mono`} />
                </label>
                <div className="space-y-1.5 text-xs font-semibold">
                  <label htmlFor="capex-warranty" className="block">Garansi Hingga</label>
                  <CraftDateInput id="capex-warranty" value={warrantyUntil} onChange={(v) => { setWarrantyUntil(v); setDirty(true); }} />
                </div>
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">2. Nilai Investasi &amp; Penyusutan</h2>
                {costLocked ? <StatusBadge label="Biaya Terkunci (Ada Kas/GL)" tone="warning" /> : null}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 text-xs font-semibold">
                  <label htmlFor="capex-date" className="block">Tanggal Pembelian *</label>
                  <CraftDateInput id="capex-date" value={purchaseDate} onChange={(v) => { setPurchaseDate(v); setDirty(true); }} allowClear={false} required disabled={costLocked} />
                </div>
                <label className="space-y-1.5 text-xs font-semibold">
                  <span>Nilai Akuisisi (Rp) *</span>
                  <input required type="number" min="1" step="1" disabled={costLocked} value={acquisitionCost} {...zeroSelect} onChange={(e) => { setAcquisitionCost(e.target.value); setDirty(true); }} className={`${inputCls} font-mono tabular-nums`} />
                </label>
                <label className="space-y-1.5 text-xs font-semibold">
                  <span className="flex items-center gap-1">Nilai Residu / Salvage (Rp) <InfoTooltip title="Nilai Sisa Akhir" content="Perkiraan nilai jual/sisa aset di akhir masa manfaat. Wajib <= nilai akuisisi." /></span>
                  <input type="number" min="0" step="1" disabled={depLocked} value={salvageValue} {...zeroSelect} onChange={(e) => { setSalvageValue(e.target.value); setDirty(true); }} className={`${inputCls} font-mono tabular-nums`} />
                </label>
                <label className="space-y-1.5 text-xs font-semibold">
                  <span>Umur Ekonomis (Bulan)</span>
                  <input type="number" min="1" max="600" step="1" disabled={depLocked} value={usefulLife} {...zeroSelect} onChange={(e) => { setUsefulLife(e.target.value); setDirty(true); }} placeholder="36" className={`${inputCls} font-mono tabular-nums`} />
                </label>
                <div className="space-y-1.5 text-xs font-semibold">
                  <label htmlFor="capex-dep-start" className="block">Mulai Penyusutan (Opsional)</label>
                  <CraftDateInput id="capex-dep-start" value={depStartDate} onChange={(v) => { setDepStartDate(v); setDirty(true); }} disabled={depLocked} placeholder="Ikut tgl beli" />
                </div>
                <label className="space-y-1.5 text-xs font-semibold">
                  <span>Target Balik Modal (Bulan)</span>
                  <input type="number" min="1" max="600" step="1" value={targetMonths} {...zeroSelect} onChange={(e) => { setTargetMonths(e.target.value); setDirty(true); }} placeholder="12" className={`${inputCls} font-mono tabular-nums`} />
                </label>
                {!depPreview.valid && depPreview.error ? (
                  <p className="text-xs font-semibold text-[var(--danger-fg)] sm:col-span-2">{depPreview.error}</p>
                ) : null}
                <label className="space-y-1.5 text-xs font-semibold sm:col-span-2">
                  <span>Catatan Pembelian</span>
                  <textarea rows={2} value={notes} onChange={(e) => { setNotes(e.target.value); setDirty(true); }} placeholder="Opsional — spesifikasi daya listrik, paket instalasi, dll." className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--text)] focus:border-[var(--primary)] focus:outline-none" />
                </label>
                {!isEdit ? (
                  <label className="flex items-center gap-2 text-xs font-medium text-[var(--text)] sm:col-span-2">
                    <input type="checkbox" checked={recordCashOut} onChange={(e) => { setRecordCashOut(e.target.checked); setDirty(true); }} className="h-4 w-4 accent-[var(--primary)]" />
                    Catat arus kas keluar otomatis (<code>CAPEX_OUT</code> BISNIS, tidak masuk beban P&amp;L)
                  </label>
                ) : null}
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">3. Bukti Pembelian Privat (Opsional)</h2>
              {proofAssetId ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--success)]/40 bg-[var(--success-bg)]/30 px-3.5 py-2.5 text-xs">
                  <StatusBadge label="Lampiran privat terhubung" tone="success" />
                  <button type="button" onClick={() => { setProofAssetId(null); setDirty(true); }} className="font-semibold text-[var(--danger-fg)] hover:underline">
                    Hapus Lampiran
                  </button>
                </div>
              ) : (
                <CraftSingleImageUpload
                  visibility="private_assets"
                  valueLabel="Foto Kwitansi / Invoice Aset"
                  helperText="Disimpan privat (CASH_RECEIPT, maks. 5 MB) — hanya via Signed URL <= 5 menit."
                  maxFileSizeMB={5}
                  allowedMimeTypes={["image/jpeg", "image/png", "image/webp", "application/pdf"]}
                  stripExif={false}
                  optimizeWebP={false}
                  enableImageStudio={false}
                  disabled={uploadingProof || !accessToken || !activeTenantId}
                  onUpload={handleProofUpload}
                  onUploaded={(res) => {
                    setProofAssetId(res.id);
                    setDirty(true);
                    setFeedback({ kind: "success", text: "Bukti pembelian berhasil diunggah ke penyimpanan privat." });
                  }}
                />
              )}
            </SurfaceCard>
          </div>

          <aside style={asideStyle} className={`lg:sticky lg:top-20 ${asideScrollCls}`}>
            <div ref={asideContentRef} className="space-y-4">
              <SurfaceCard className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">Ringkasan &amp; Simulasi</h3>
                  <StatusBadge label={isEdit ? "Mode Edit" : "Aset Baru"} tone="info" />
                </div>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Nilai Akuisisi</dt><dd className="font-mono font-bold tabular-nums">{formatIdr(acquisitionCost || "0")}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Dasar Disusutkan</dt><dd className="font-mono font-bold tabular-nums">{formatIdr(String(depPreview.depreciableBase))}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Est. Susut / Bln</dt><dd className="font-mono font-bold tabular-nums">{depPreview.monthlyAmount > 0 ? formatIdr(String(depPreview.monthlyAmount)) : "—"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Target Balik Modal / Bln</dt><dd className="font-mono font-bold tabular-nums">{estMonthlyRoi > 0 ? formatIdr(String(Math.round(estMonthlyRoi))) : "—"}</dd></div>
                  {existing ? (
                    <>
                      <div className="flex justify-between gap-2 border-t border-[var(--border)]/70 pt-2"><dt className="text-[var(--text-muted)]">Nilai Buku Bersih</dt><dd className="font-mono font-bold tabular-nums">{formatIdr(existing.net_book_value)}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Bobot Modal Portofolio</dt><dd className="font-mono font-bold tabular-nums">{existing.cost_weight_pct}%</dd></div>
                      <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">ROI Proporsional</dt><dd className="font-mono font-bold tabular-nums">{existing.payback_progress_pct}%</dd></div>
                    </>
                  ) : null}
                </dl>
                <ActionButton type="submit" disabled={saveMut.isPending || uploadingProof || !depPreview.valid} className="min-h-10 w-full">
                  {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan Aset CapEx"}
                </ActionButton>
              </SurfaceCard>
            </div>
          </aside>
        </form>
      )}
    </FinancePageShell>
  );
}
