"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ActionButton, EmptyState, ErrorState, FeedbackBanner, SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { InventoryItemPickerModal } from "@/components/InventoryItemPickerModal";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useInventoryPermissions } from "@/hooks/useInventoryPermissions";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import { listInventoryItemsPage, type InventoryItemDto, type MasterRefItem } from "@/lib/f3-api";
import { createIdempotencyKey, createPurchase, type PurchasePaymentStatus } from "@/lib/f4-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { sumDecimalStrings, type FeedbackState } from "./inventory-labels";
import {
  addDaysToIsoDate, compareDecimalStrings, filterLocationsForOutlet, findDuplicateLotCodes,
  generateSuggestedLotCode, multiplyDecimalStrings,
  type PurchaseOutletRef, type PurchasePaymentMethodRef,
  type PurchaseStorageLocationRef, type PurchaseSupplierRef,
} from "./purchase-form-utils";
import { PurchaseHeaderCard } from "./PurchaseHeaderCard";
import { PurchaseItemLineCard, type DraftPurchaseLine } from "./PurchaseItemLineCard";
import { PurchaseSummarySidebar } from "./PurchaseSummarySidebar";

function makeEmptyLine(seq: number, defaultLocationId = ""): DraftPurchaseLine {
  return {
    key: `line-${seq}`,
    inventory_item_id: "",
    selectedItem: null,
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

const ALL_TYPE_OPTIONS = [
  { value: "", label: "Semua Jenis" },
  { value: "RAW_MATERIAL", label: "Bahan Baku" },
  { value: "PACKAGING", label: "Kemasan" },
  { value: "SUB_RECIPE", label: "Sub-Resep" },
  { value: "FINISHED_GOOD", label: "Produk Jadi" },
];

export function PurchaseCreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const draftIdemKeyRef = useRef<string>(createIdempotencyKey("po"));
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const [outletId, setOutletId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [payStatus, setPayStatus] = useState<PurchasePaymentStatus>("LUNAS");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [includeNonRaw, setIncludeNonRaw] = useState(false);
  const [lineSeq, setLineSeq] = useState(2);
  const [lines, setLines] = useState<DraftPurchaseLine[]>([makeEmptyLine(1)]);
  const [pickerLineKey, setPickerLineKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => { hydrate(); }, [hydrate]);

  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const ready = Boolean(accessToken && activeTenantId);
  const perms = useInventoryPermissions(auth);
  const { timeZone, todayIso } = useTenantTimezone(auth);

  useEffect(() => {
    if (!purchaseDate && todayIso) setPurchaseDate(todayIso);
  }, [purchaseDate, todayIso]);

  const isDirty = Boolean(
    supplierId || notes.trim() || lines.some((l) => l.inventory_item_id || l.lot_code.trim() || l.pack_price.trim()),
  );
  useUnsavedChangesGuard(isDirty);
  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(
    `${lines.length}-${payStatus}-${isFullscreen}`,
  );

  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", activeTenantId],
    queryFn: () => tenantRequest<PurchaseOutletRef[]>("/outlets?page=1&per_page=100", { method: "GET" }, auth),
    enabled: ready && perms.canManagePurchases,
  });
  const suppliersQ = useQuery({
    queryKey: ["tenant", "masters", "suppliers", activeTenantId],
    queryFn: () => tenantRequest<PurchaseSupplierRef[]>("/masters/suppliers?page=1&per_page=100", { method: "GET" }, auth),
    enabled: ready && perms.canManagePurchases,
  });
  const locsQ = useQuery({
    queryKey: ["tenant", "masters", "storage-locations", activeTenantId],
    queryFn: () => tenantRequest<PurchaseStorageLocationRef[]>("/masters/storage-locations?page=1&per_page=100", { method: "GET" }, auth),
    enabled: ready && perms.canManagePurchases,
  });
  const catsQ = useQuery({
    queryKey: ["tenant", "masters", "categories", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth),
    enabled: ready && perms.canManagePurchases,
  });
  const pmQ = useQuery({
    queryKey: ["tenant", "masters", "payment-methods", activeTenantId],
    queryFn: () => tenantRequest<PurchasePaymentMethodRef[]>("/masters/payment-methods?page=1&per_page=100", { method: "GET" }, auth),
    enabled: ready && perms.canManagePurchases,
  });

  const outlets = useMemo(() => outletsQ.data?.data ?? [], [outletsQ.data]);
  const suppliers = useMemo(() => suppliersQ.data?.data ?? [], [suppliersQ.data]);
  const allLocations = useMemo(() => locsQ.data?.data ?? [], [locsQ.data]);
  const activePaymentMethods = useMemo(
    () => (pmQ.data?.data ?? []).filter((pm) => pm.is_active),
    [pmQ.data],
  );
  const visibleLocations = useMemo(
    () => filterLocationsForOutlet(allLocations, outletId),
    [allLocations, outletId],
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

  const prefilledRef = useRef(false);
  useEffect(() => {
    if (prefilledRef.current || typeof window === "undefined" || !ready || outlets.length === 0) return;
    const sp = new URLSearchParams(window.location.search);
    const qOutlet = sp.get("outlet_id")?.trim();
    const qItem = sp.get("item_id")?.trim();
    if (!qOutlet && !qItem) { prefilledRef.current = true; return; }
    prefilledRef.current = true;
    const resolvedOutlet = qOutlet && outlets.some((o) => o.id === qOutlet) ? qOutlet : outlets[0].id;
    setOutletId(resolvedOutlet);
    if (qItem) {
      void listInventoryItemsPage(auth, { ids: [qItem], perPage: 1 }).then((res) => {
        const item = res.data[0];
        if (!item) return;
        if (item.item_type !== "RAW_MATERIAL" && item.item_type !== "PACKAGING") setIncludeNonRaw(true);
        const validLocs = filterLocationsForOutlet(allLocations, resolvedOutlet);
        applySelectedItemToLine(lines[0]?.key ?? "line-1", item, 0, validLocs);
      }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outlets, allLocations, ready]);

  const refLoading = outletsQ.isLoading || suppliersQ.isLoading || locsQ.isLoading || pmQ.isLoading;
  const refError = outletsQ.error ?? suppliersQ.error ?? locsQ.error ?? pmQ.error;
  const totalCostStr = sumDecimalStrings(lines.map((l) => l.actual_total_cost));
  const paidPreview = payStatus === "LUNAS" ? totalCostStr : payStatus === "TEMPO" ? "0.0000" : paidAmount.trim() || "0";
  const remainingPreview =
    payStatus === "LUNAS" ? "0.0000" : payStatus === "TEMPO" ? totalCostStr : sumDecimalStrings([totalCostStr, `-${paidAmount.trim() || "0"}`]);

  function applySelectedItemToLine(
    key: string,
    item: InventoryItemDto,
    lineIdx: number,
    locs = visibleLocations,
  ) {
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const validDefaultLoc =
          item.default_storage_location_id && locs.some((loc) => loc.id === item.default_storage_location_id)
            ? item.default_storage_location_id
            : l.storage_location_id || locs[0]?.id || "";
        const qtyBuy = compareDecimalStrings(l.qty_purchased, "0") > 0 ? l.qty_purchased : "1";
        const autoBase = multiplyDecimalStrings(qtyBuy, item.pack_size_base_qty || "1");
        const autoExpiry =
          item.default_shelf_life_days && item.default_shelf_life_days > 0
            ? addDaysToIsoDate(purchaseDate || todayIso, item.default_shelf_life_days)
            : l.expiry_date;
        const autoLot = l.lot_code.trim()
          ? l.lot_code
          : generateSuggestedLotCode(purchaseDate || todayIso, item.sku_code, lineIdx + 1);
        return {
          ...l,
          inventory_item_id: item.id,
          selectedItem: item,
          storage_location_id: validDefaultLoc,
          qty_purchased: qtyBuy,
          qty_base_received: autoBase,
          expiry_date: autoExpiry,
          lot_code: autoLot,
        };
      }),
    );
  }

  function handleOutletChange(nextOutletId: string) {
    setOutletId(nextOutletId);
    const validLocs = filterLocationsForOutlet(allLocations, nextOutletId);
    const fallbackLoc = validLocs[0]?.id ?? "";
    setLines((prev) =>
      prev.map((l) =>
        validLocs.some((loc) => loc.id === l.storage_location_id) ? l : { ...l, storage_location_id: fallbackLoc },
      ),
    );
  }

  function handleSupplierChange(nextSupplierId: string) {
    setSupplierId(nextSupplierId);
    const sup = suppliers.find((s) => s.id === nextSupplierId);
    if (sup && sup.default_payment_terms_days > 0 && payStatus !== "LUNAS") {
      setDueDate(addDaysToIsoDate(purchaseDate || todayIso, sup.default_payment_terms_days));
    }
  }

  function handlePayStatusChange(next: PurchasePaymentStatus) {
    setPayStatus(next);
    if (next === "LUNAS") { setDueDate(""); setPaidAmount(""); }
    else if (selectedSupplier && selectedSupplier.default_payment_terms_days > 0 && !dueDate) {
      setDueDate(addDaysToIsoDate(purchaseDate || todayIso, selectedSupplier.default_payment_terms_days));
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
          notes: notes.trim() || null,
          items: lines.map((l) => ({
            inventory_item_id: l.inventory_item_id,
            storage_location_id: l.storage_location_id,
            lot_code: l.lot_code.trim(),
            qty_purchased: l.qty_purchased.trim(),
            qty_base_received: l.qty_base_received.trim(),
            pack_price: l.pack_price.trim() || l.actual_total_cost.trim(),
            actual_total_cost: l.actual_total_cost.trim(),
            expiry_date: l.expiry_date || undefined,
            update_reference_cost: l.update_reference_cost,
          })),
        },
        draftIdemKeyRef.current,
      ),
    onSuccess: () => {
      draftIdemKeyRef.current = createIdempotencyKey("po");
      void qc.invalidateQueries({ queryKey: ["tenant", "purchases"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "purchases-summary"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots-summary"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
      router.push("/inventory?tab=purchases");
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mencatat pembelian." }),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!outletId || !supplierId || !purchaseDate) return setFeedback({ kind: "error", text: "Outlet, pemasok, dan tanggal pembelian wajib diisi." });
    if (payStatus !== "TEMPO" && !paymentMethodId) return setFeedback({ kind: "error", text: "Metode pembayaran wajib dipilih untuk status Lunas atau Sebagian." });
    if (payStatus !== "LUNAS" && dueDate && dueDate < purchaseDate) return setFeedback({ kind: "error", text: "Tanggal jatuh tempo tidak boleh lebih awal dari tanggal pembelian." });
    if (duplicateLots.size > 0) return setFeedback({ kind: "error", text: "Terdapat kode lot duplikat di antara baris item." });
    for (const [idx, l] of lines.entries()) {
      if (!l.inventory_item_id || !l.storage_location_id || !l.lot_code.trim()) return setFeedback({ kind: "error", text: `Baris ${idx + 1}: bahan/kemasan, lokasi simpan, dan kode lot wajib diisi.` });
      if (compareDecimalStrings(l.qty_purchased, "0") <= 0 || compareDecimalStrings(l.qty_base_received, "0") <= 0) return setFeedback({ kind: "error", text: `Baris ${idx + 1}: qty kemasan dan qty diterima harus > 0.` });
      if (!l.actual_total_cost.trim() || compareDecimalStrings(l.actual_total_cost, "0") < 0) return setFeedback({ kind: "error", text: `Baris ${idx + 1}: total biaya aktual tidak boleh negatif.` });
      if (l.expiry_date && l.expiry_date < todayIso) return setFeedback({ kind: "error", text: `Baris ${idx + 1}: tanggal kedaluwarsa tidak boleh sudah lewat (SP-02).` });
    }
    if (payStatus === "PARTIAL" && (compareDecimalStrings(paidAmount, "0") <= 0 || compareDecimalStrings(paidAmount, totalCostStr) >= 0)) {
      return setFeedback({ kind: "error", text: "Untuk status Sebagian, nominal dibayar awal harus > Rp 0 dan < Total Tagihan." });
    }
    saveMut.mutate();
  }

  if (!ready) {
    return (
      <SurfaceCard>
        <p className="text-sm">Silakan <Link href="/login" className="font-semibold text-[var(--primary)] underline">masuk terlebih dahulu</Link> untuk mencatat pembelian bahan.</p>
      </SurfaceCard>
    );
  }
  if (!perms.isLoading && !perms.canManagePurchases) {
    return (
      <EmptyState
        title="Akses Dibatasi (RBAC)"
        description="Peran akun Anda tidak memiliki izin mencatat pembelian bahan (inventory.manage_purchases)."
        actionLabel="Kembali ke Persediaan"
        onAction={() => router.push("/inventory?tab=purchases")}
      />
    );
  }

  const shellCls = isFullscreen ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "";
  const activePickerIdx = pickerLineKey ? lines.findIndex((l) => l.key === pickerLineKey) : -1;

  return (
    <div ref={scrollRef} className={shellCls}>
      <form id="purchase-create-form" onSubmit={handleSubmit} className="space-y-5">
        <CatalogStickyBar
          backHref="/inventory?tab=purchases"
          backLabel="Kembali ke Pembelian Bahan"
          title="Catat Pembelian Bahan Baru"
          subtitle="Penerbitan lot FEFO baru, pelacakan hutang supplier, dan sinkronisasi otomatis ke kas bisnis."
          isDirty={isDirty}
          isSaving={saveMut.isPending}
          saveLabel="Simpan Pembelian"
          formId="purchase-create-form"
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          scrollContainerRef={scrollRef}
        />

        {refError ? (
          <ErrorState
            message={refError instanceof Error ? refError.message : "Gagal memuat data referensi pembelian."}
            onRetry={() => { void outletsQ.refetch(); void suppliersQ.refetch(); void locsQ.refetch(); void pmQ.refetch(); }}
          />
        ) : null}
        <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div ref={leftRef} className="space-y-5">
            <PurchaseHeaderCard
              loading={refLoading}
              loadingOutlets={outletsQ.isLoading}
              loadingSuppliers={suppliersQ.isLoading}
              loadingPaymentMethods={pmQ.isLoading}
              timeZone={timeZone}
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
              notes={notes}
              onOutletChange={handleOutletChange}
              onSupplierChange={handleSupplierChange}
              onPurchaseDateChange={setPurchaseDate}
              onPayStatusChange={handlePayStatusChange}
              onPaymentMethodChange={setPaymentMethodId}
              onPaidAmountChange={setPaidAmount}
              onDueDateChange={setDueDate}
              onNotesChange={setNotes}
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
                    setLines((prev) => [makeEmptyLine(lineSeq, defaultLoc), ...prev]);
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
                    today={todayIso}
                    canRemove={lines.length > 1}
                    isDuplicateLot={Boolean(line.lot_code.trim()) && duplicateLots.has(line.lot_code.trim().toUpperCase())}
                    locations={visibleLocations}
                    loadingLocations={locsQ.isLoading}
                    onOpenItemPicker={() => setPickerLineKey(line.key)}
                    onChange={(patch) => setLines((prev) => prev.map((l) => (l.key === line.key ? { ...l, ...patch } : l)))}
                    onRemove={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                  />
                ))}
              </div>
            </SurfaceCard>
          </div>

          <aside ref={asideContentRef} style={asideStyle} className={`lg:sticky lg:top-20 lg:self-start ${asideScrollCls}`}>
            <PurchaseSummarySidebar
              payStatus={payStatus}
              lineCount={lines.length}
              totalCostStr={totalCostStr}
              paidPreview={paidPreview}
              remainingPreview={remainingPreview}
              feedback={feedback}
              isSaving={saveMut.isPending}
              hasItemSelected={lines.some((l) => Boolean(l.inventory_item_id))}
              onDismissFeedback={() => setFeedback(null)}
            />
          </aside>
        </div>
      </form>

      <InventoryItemPickerModal
        open={Boolean(pickerLineKey)}
        auth={auth}
        categories={catsQ.data?.data ?? []}
        excludeType={includeNonRaw ? "" : "FINISHED_GOOD"}
        typeFilterOptions={includeNonRaw ? ALL_TYPE_OPTIONS : undefined}
        title="Pilih Bahan / Kemasan Pembelian"
        onClose={() => setPickerLineKey(null)}
        onSelect={(item) => {
          if (pickerLineKey) applySelectedItemToLine(pickerLineKey, item, Math.max(0, activePickerIdx));
        }}
      />
    </div>
  );
}
