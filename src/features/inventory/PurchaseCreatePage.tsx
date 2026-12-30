"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ActionButton, ArrowLeft, ContextualGuideBanner, EmptyState, ErrorState,
  MoneyText, StatusBadge, SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { listInventoryItems } from "@/lib/f3-api";
import { createIdempotencyKey, createPurchase, type PurchasePaymentStatus } from "@/lib/f4-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { PAY_STATUS_META, sumDecimalStrings, type FeedbackState } from "./inventory-labels";
import {
  addDaysToIsoDate, compareDecimalStrings, filterLocationsForOutlet, findDuplicateLotCodes,
  getLocalTodayIso, type PurchaseOutletRef, type PurchasePaymentMethodRef,
  type PurchaseStorageLocationRef, type PurchaseSupplierRef,
} from "./purchase-form-utils";
import { PurchaseHeaderCard } from "./PurchaseHeaderCard";
import { PurchaseItemLineCard, type DraftPurchaseLine } from "./PurchaseItemLineCard";

function makeEmptyLine(seq: number, defaultLocationId = ""): DraftPurchaseLine {
  return {
    key: `line-${seq}`,
    inventory_item_id: "",
    storage_location_id: defaultLocationId,
    lot_code: "",
    qty_purchased: "1",
    qty_base_received: "",
    pack_price: "",
    actual_total_cost: "",
    manual_total_override: false,
    expiry_date: "",
    update_reference_cost: true,
  };
}

export function PurchaseCreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const today = useMemo(() => getLocalTodayIso("Asia/Jakarta"), []);
  const draftIdemKeyRef = useRef<string>(createIdempotencyKey("po"));
  const feedbackRef = useRef<HTMLDivElement>(null);

  const [outletId, setOutletId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(today);
  const [payStatus, setPayStatus] = useState<PurchasePaymentStatus>("LUNAS");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [includeNonRaw, setIncludeNonRaw] = useState(false);
  const [lineSeq, setLineSeq] = useState(2);
  const [lines, setLines] = useState<DraftPurchaseLine[]>([makeEmptyLine(1)]);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const ready = Boolean(accessToken && activeTenantId);

  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", activeTenantId],
    queryFn: () => tenantRequest<PurchaseOutletRef[]>("/outlets?page=1&per_page=100", { method: "GET" }, auth),
    enabled: ready,
  });
  const suppliersQ = useQuery({
    queryKey: ["tenant", "masters", "suppliers", activeTenantId],
    queryFn: () => tenantRequest<PurchaseSupplierRef[]>("/masters/suppliers?page=1&per_page=100", { method: "GET" }, auth),
    enabled: ready,
  });
  const locsQ = useQuery({
    queryKey: ["tenant", "masters", "storage-locations", activeTenantId],
    queryFn: () => tenantRequest<PurchaseStorageLocationRef[]>("/masters/storage-locations?page=1&per_page=100", { method: "GET" }, auth),
    enabled: ready,
  });
  const itemsQ = useQuery({
    queryKey: ["tenant", "inventory-items", activeTenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: ready,
  });
  const pmQ = useQuery({
    queryKey: ["tenant", "masters", "payment-methods", activeTenantId],
    queryFn: () => tenantRequest<PurchasePaymentMethodRef[]>("/masters/payment-methods?page=1&per_page=100", { method: "GET" }, auth),
    enabled: ready,
  });

  const outlets = useMemo(() => outletsQ.data?.data ?? [], [outletsQ.data]);
  const suppliers = useMemo(() => suppliersQ.data?.data ?? [], [suppliersQ.data]);
  const allLocations = useMemo(() => locsQ.data?.data ?? [], [locsQ.data]);
  const allItems = useMemo(() => itemsQ.data?.data ?? [], [itemsQ.data]);
  const activePaymentMethods = useMemo(
    () => (pmQ.data?.data ?? []).filter((pm) => pm.is_active),
    [pmQ.data],
  );
  const visibleLocations = useMemo(
    () => filterLocationsForOutlet(allLocations, outletId),
    [allLocations, outletId],
  );
  const selectableItems = useMemo(
    () =>
      includeNonRaw
        ? allItems
        : allItems.filter((i) => i.item_type === "RAW_MATERIAL" || i.item_type === "PACKAGING"),
    [allItems, includeNonRaw],
  );
  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === supplierId) ?? null,
    [suppliers, supplierId],
  );
  const duplicateLots = useMemo(
    () => findDuplicateLotCodes(lines.map((l) => l.lot_code)),
    [lines],
  );

  useEffect(() => {
    if (!outletId && outlets.length > 0) setOutletId(outlets[0].id);
  }, [outletId, outlets]);

  // Pre-fill outlet & finished good / item line when navigated from POS Out-of-Stock popover (P1-16).
  const prefilledRef = useRef(false);
  useEffect(() => {
    if (prefilledRef.current || typeof window === "undefined" || outlets.length === 0 || allItems.length === 0) {
      return;
    }
    const sp = new URLSearchParams(window.location.search);
    const qOutlet = sp.get("outlet_id")?.trim();
    const qItem = sp.get("item_id")?.trim();
    if (!qOutlet && !qItem) {
      prefilledRef.current = true;
      return;
    }
    const resolvedOutlet = qOutlet && outlets.some((o) => o.id === qOutlet) ? qOutlet : outlets[0].id;
    setOutletId(resolvedOutlet);
    if (qItem && allItems.some((it) => it.id === qItem)) {
      const item = allItems.find((it) => it.id === qItem);
      if (item && item.item_type !== "RAW_MATERIAL" && item.item_type !== "PACKAGING") {
        setIncludeNonRaw(true);
      }
      const validLocs = filterLocationsForOutlet(allLocations, resolvedOutlet);
      setLines((prev) => {
        if (prev.length === 0 || prev[0].inventory_item_id) return prev;
        const first = {
          ...prev[0],
          inventory_item_id: qItem,
          storage_location_id: validLocs[0]?.id ?? prev[0].storage_location_id,
        };
        return [first, ...prev.slice(1)];
      });
    }
    prefilledRef.current = true;
  }, [outlets, allItems, allLocations]);

  const refLoading =
    outletsQ.isLoading || suppliersQ.isLoading || locsQ.isLoading || itemsQ.isLoading || pmQ.isLoading;
  const refError = outletsQ.error ?? suppliersQ.error ?? locsQ.error ?? itemsQ.error ?? pmQ.error;
  const missingMasterHint =
    !refLoading && !refError && (outlets.length === 0 || suppliers.length === 0 || allLocations.length === 0 || allItems.length === 0);

  const totalCostStr = sumDecimalStrings(lines.map((l) => l.actual_total_cost));
  const paidPreview =
    payStatus === "LUNAS" ? totalCostStr : payStatus === "TEMPO" ? "0.0000" : paidAmount.trim() || "0";
  const remainingPreview =
    payStatus === "LUNAS"
      ? "0.0000"
      : payStatus === "TEMPO"
        ? totalCostStr
        : sumDecimalStrings([totalCostStr, `-${paidAmount.trim() || "0"}`]);

  function showError(text: string) {
    setFeedback({ kind: "error", text });
    requestAnimationFrame(() => feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  function handleOutletChange(nextOutletId: string) {
    setOutletId(nextOutletId);
    const validLocs = filterLocationsForOutlet(allLocations, nextOutletId);
    const fallbackLoc = validLocs[0]?.id ?? "";
    setLines((prev) =>
      prev.map((l) =>
        validLocs.some((loc) => loc.id === l.storage_location_id)
          ? l
          : { ...l, storage_location_id: fallbackLoc },
      ),
    );
  }

  function handleSupplierChange(nextSupplierId: string) {
    setSupplierId(nextSupplierId);
    const sup = suppliers.find((s) => s.id === nextSupplierId);
    if (sup && sup.default_payment_terms_days > 0 && payStatus !== "LUNAS") {
      setDueDate(addDaysToIsoDate(purchaseDate || today, sup.default_payment_terms_days));
    }
  }

  function handlePayStatusChange(next: PurchasePaymentStatus) {
    setPayStatus(next);
    if (next === "LUNAS") {
      setDueDate("");
      setPaidAmount("");
    } else if (selectedSupplier && selectedSupplier.default_payment_terms_days > 0 && !dueDate) {
      setDueDate(addDaysToIsoDate(purchaseDate || today, selectedSupplier.default_payment_terms_days));
    }
  }

  const saveMut = useMutation({
    mutationFn: () =>
      createPurchase(
        auth,
        {
          outlet_id: outletId,
          supplier_id: supplierId,
          purchase_date: purchaseDate,
          payment_status: payStatus,
          paid_amount: payStatus === "PARTIAL" ? paidAmount.trim() : undefined,
          payment_method_id: payStatus === "TEMPO" ? null : paymentMethodId || null,
          due_date: payStatus === "LUNAS" ? null : dueDate || null,
          items: lines.map((l) => ({
            inventory_item_id: l.inventory_item_id,
            storage_location_id: l.storage_location_id,
            lot_code: l.lot_code.trim(),
            qty_purchased: l.qty_purchased.trim(),
            qty_base_received: l.qty_base_received.trim(),
            pack_price: l.pack_price.trim() || l.actual_total_cost.trim(),
            actual_total_cost: l.actual_total_cost.trim(),
            expiry_date: l.expiry_date || null,
            update_reference_cost: l.update_reference_cost,
          })),
        },
        draftIdemKeyRef.current,
      ),
    onSuccess: () => {
      draftIdemKeyRef.current = createIdempotencyKey("po");
      void qc.invalidateQueries({ queryKey: ["tenant", "purchases"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "payables"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "purchase-detail"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
      router.push("/inventory?tab=purchases");
    },
    onError: (err) => showError(err instanceof Error ? err.message : "Gagal mencatat pembelian."),
  });

  function updateLine(key: string, patch: Partial<DraftPurchaseLine>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!outletId || !supplierId || !purchaseDate) return showError("Outlet, pemasok, dan tanggal pembelian wajib diisi.");
    if (payStatus !== "TEMPO" && !paymentMethodId) return showError("Metode pembayaran wajib dipilih untuk status Lunas atau Sebagian.");
    if (payStatus !== "LUNAS" && dueDate && dueDate < purchaseDate) return showError("Tanggal jatuh tempo tidak boleh lebih awal dari tanggal pembelian.");
    if (duplicateLots.size > 0) return showError("Terdapat kode lot duplikat di antara baris item. Pastikan setiap kode lot unik.");
    for (const [idx, l] of lines.entries()) {
      if (!l.inventory_item_id || !l.storage_location_id || !l.lot_code.trim()) {
        return showError(`Baris ${idx + 1}: bahan/kemasan, lokasi simpan, dan kode lot wajib diisi.`);
      }
      if (compareDecimalStrings(l.qty_purchased, "0") <= 0 || compareDecimalStrings(l.qty_base_received, "0") <= 0) {
        return showError(`Baris ${idx + 1}: qty kemasan dan qty diterima harus lebih besar dari 0.`);
      }
      if (!l.actual_total_cost.trim() || compareDecimalStrings(l.actual_total_cost, "0") < 0) {
        return showError(`Baris ${idx + 1}: total biaya aktual tidak boleh negatif.`);
      }
      if (l.expiry_date && l.expiry_date < today) {
        return showError(`Baris ${idx + 1}: tanggal kedaluwarsa tidak boleh sudah lewat (SP-02).`);
      }
    }
    if (payStatus === "PARTIAL" && (compareDecimalStrings(paidAmount, "0") <= 0 || compareDecimalStrings(paidAmount, totalCostStr) >= 0)) {
      return showError("Untuk status Sebagian, nominal dibayar awal harus > Rp 0 dan < Total Tagihan.");
    }
    saveMut.mutate();
  }

  if (!ready) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan{" "}
          <Link href="/login" className="font-semibold text-[var(--primary)] underline">
            masuk terlebih dahulu
          </Link>{" "}
          untuk mencatat pembelian bahan.
        </p>
      </SurfaceCard>
    );
  }

  const payMeta = PAY_STATUS_META[payStatus] ?? { label: payStatus, tone: "neutral" as const };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <Link
          href="/inventory?tab=purchases"
          className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Pembelian Bahan
        </Link>
        <h1 className="text-2xl font-bold text-[var(--text)]">Catat Pembelian Bahan Baru</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Penerbitan lot FEFO baru, pelacakan hutang supplier, dan sinkronisasi otomatis ke kas bisnis.
        </p>
      </div>

      <ContextualGuideBanner
        storageKey="purchase-create-guide"
        title="Panduan Singkat Pencatatan Pembelian"
        summary="Pilih outlet, pemasok, lalu tambahkan bahan/kemasan sesuai nota. Lokasi simpan, kedaluwarsa, konversi satuan, dan total biaya terisi otomatis."
        compact
        defaultOpen={false}
        items={[
          { term: "Lot FEFO", description: "Setiap baris membentuk lot unik agar stok lama terpakai lebih dulu." },
          { term: "Alokasi Kas", description: "Pembayaran pembelian bahan selalu dicatat pada kas BISNIS." },
          { term: "Biaya Acuan HPP", description: "Lot gratis (Rp 0) otomatis tidak menimpa biaya acuan lama." },
        ]}
      />

      {refError ? (
        <ErrorState
          message={refError instanceof Error ? refError.message : "Gagal memuat data referensi pembelian."}
          onRetry={() => {
            void outletsQ.refetch();
            void suppliersQ.refetch();
            void locsQ.refetch();
            void itemsQ.refetch();
            void pmQ.refetch();
          }}
        />
      ) : null}

      {missingMasterHint ? (
        <EmptyState
          title="Data master referensi belum lengkap"
          description="Pastikan outlet, pemasok, lokasi simpan, dan minimal 1 item bahan/kemasan sudah tersedia di Master Data."
          actionLabel="Buka Master Data"
          onAction={() => router.push("/masters")}
        />
      ) : null}

      {feedback ? (
        <div
          ref={feedbackRef}
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <PurchaseHeaderCard
            loading={refLoading}
            loadingOutlets={outletsQ.isLoading}
            loadingSuppliers={suppliersQ.isLoading}
            loadingPaymentMethods={pmQ.isLoading}
            outlets={outlets}
            suppliers={suppliers}
            paymentMethods={activePaymentMethods}
            selectedSupplier={selectedSupplier}
            outletId={outletId}
            supplierId={supplierId}
            purchaseDate={purchaseDate}
            payStatus={payStatus}
            paymentMethodId={paymentMethodId}
            paidAmount={paidAmount}
            dueDate={dueDate}
            onOutletChange={handleOutletChange}
            onSupplierChange={handleSupplierChange}
            onPurchaseDateChange={setPurchaseDate}
            onPayStatusChange={handlePayStatusChange}
            onPaymentMethodChange={setPaymentMethodId}
            onPaidAmountChange={setPaidAmount}
            onDueDateChange={setDueDate}
          />

          <SurfaceCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[var(--text)]">Rincian Item &amp; Lot FEFO</h2>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
                  <input
                    type="checkbox"
                    checked={includeNonRaw}
                    onChange={(e) => setIncludeNonRaw(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--primary)]"
                  />
                  Sertakan Barang Jadi / Sub-Resep (untuk pembelian resale)
                </label>
              </div>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => {
                  const defaultLoc = visibleLocations[0]?.id ?? "";
                  setLines((prev) => [...prev, makeEmptyLine(lineSeq, defaultLoc)]);
                  setLineSeq((s) => s + 1);
                }}
              >
                + Tambah Baris Item
              </ActionButton>
            </div>
            <div className="space-y-4">
              {lines.map((line, idx) => (
                <PurchaseItemLineCard
                  key={line.key}
                  line={line}
                  index={idx}
                  purchaseDate={purchaseDate}
                  today={today}
                  canRemove={lines.length > 1}
                  isDuplicateLot={Boolean(line.lot_code.trim()) && duplicateLots.has(line.lot_code.trim().toUpperCase())}
                  items={selectableItems}
                  locations={visibleLocations}
                  loadingItems={itemsQ.isLoading}
                  loadingLocations={locsQ.isLoading}
                  onChange={(patch) => updateLine(line.key, patch)}
                  onRemove={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                />
              ))}
            </div>
          </SurfaceCard>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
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
                <span className="font-mono font-semibold tabular-nums">{lines.length}</span>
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
            {feedback?.kind === "error" ? (
              <p className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger-fg)]">
                {feedback.text}
              </p>
            ) : null}
            <div className="flex flex-col gap-2">
              <ActionButton type="submit" disabled={saveMut.isPending} className="w-full justify-center">
                {saveMut.isPending ? "Menyimpan..." : "Simpan Pembelian & Terbitkan Lot"}
              </ActionButton>
              <Link
                href="/inventory?tab=purchases"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
              >
                Batal
              </Link>
            </div>
          </SurfaceCard>
        </aside>
      </div>
    </form>
  );
}
