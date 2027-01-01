"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ActionButton,
  ContextualGuideBanner,
  CraftSelect,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  InfoTooltip,
  MoneyText,
  Search,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  X,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { InventoryItemPickerModal } from "@/components/InventoryItemPickerModal";
import { useCatalogPermissions } from "@/hooks/useCatalogPermissions";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import type { InventoryItemDto, MasterRefItem } from "@/lib/inventory-items-api";
import {
  createModifier,
  getModifier,
  listModifierGroups,
  updateModifier,
  type DeductionTrigger,
} from "@/lib/modifiers-api";
import { formatUnitCostRp } from "@/lib/number-format";
import { useTenantContextStore } from "@/stores/tenant-context";

const TRIGGER_OPTIONS = [
  { value: "ON_PRODUCTION", label: "Saat Produksi" },
  { value: "ON_SALE_FULFILLMENT", label: "Saat Penjualan" },
];

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums";

export function ModifierFormPage({
  mode,
  modifierId,
}: {
  mode: "create" | "edit";
  modifierId?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const duplicateId = mode === "create" ? searchParams.get("duplicate") : null;
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = useMemo(
    () => ({ token: accessToken, tenantId: activeTenantId }),
    [accessToken, activeTenantId],
  );
  const perms = useCatalogPermissions(auth);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const [pickerOpen, setPickerOpen] = useState(false);

  const [mGroup, setMGroup] = useState("");
  const [mName, setMName] = useState("");
  const [priceDelta, setPriceDelta] = useState("0");
  const [linkItemId, setLinkItemId] = useState("");
  const [linkItemLabel, setLinkItemLabel] = useState("");
  const [linkUnitCode, setLinkUnitCode] = useState("unit");
  const [linkUnitCost, setLinkUnitCost] = useState<string | null>(null);
  const [linkQty, setLinkQty] = useState("");
  const [trigger, setTrigger] = useState<DeductionTrigger | "">("");
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useUnsavedChangesGuard(isDirty);
  const sidebarSync = useSyncedSidebarHeight(`${linkItemId}-${isFullscreen}`);

  const sourceId = mode === "edit" ? modifierId : duplicateId;
  const groupsQuery = useQuery({
    queryKey: ["tenant", "modifier-groups", activeTenantId],
    queryFn: () => listModifierGroups(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const catsQuery = useQuery({
    queryKey: ["tenant", "masters", "categories", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const detailQuery = useQuery({
    queryKey: ["tenant", "modifier-detail", activeTenantId, sourceId],
    queryFn: () => getModifier(auth, sourceId!),
    enabled: Boolean(sourceId && accessToken && activeTenantId),
  });

  const existing = detailQuery.data?.data;

  useEffect(() => {
    if (!existing || hydratedId === existing.id) return;
    setMGroup(existing.modifier_group_id);
    setMName(mode === "edit" ? existing.name : `${existing.name} (Salinan)`);
    setPriceDelta(String(existing.price_delta ?? "0"));
    setLinkItemId(existing.linked_inventory_item_id ?? "");
    setLinkItemLabel(
      existing.linked_item_sku && existing.linked_item_name
        ? `${existing.linked_item_sku} — ${existing.linked_item_name}`
        : "",
    );
    setLinkUnitCode(existing.linked_unit_code ?? "unit");
    setLinkUnitCost(existing.linked_unit_cost ?? null);
    setLinkQty(existing.linked_qty_base ? String(existing.linked_qty_base) : "");
    setTrigger(existing.deduction_trigger ?? "");
    setIsDirty(mode === "create" && Boolean(duplicateId));
    setHydratedId(existing.id);
  }, [existing, hydratedId, mode, duplicateId]);

  const markDirty = () => setIsDirty(true);

  const estCost = useMemo(() => {
    if (!linkItemId || !linkUnitCost || !linkQty.trim()) return null;
    const cost = Number(linkUnitCost) * Number(linkQty);
    return Number.isFinite(cost) ? cost : null;
  }, [linkItemId, linkUnitCost, linkQty]);
  const deltaNum = Number(priceDelta || "0");
  const estMargin = estCost !== null ? deltaNum - estCost : null;
  const isMarginEroded = estMargin !== null && estMargin <= 0;

  const saveMut = useMutation({
    mutationFn: () => {
      if (!mGroup) throw new Error("Grup modifier wajib dipilih.");
      if (deltaNum < 0) throw new Error("Tambahan harga tidak boleh negatif (wajib ≥ Rp 0).");
      if (linkItemId && (!linkQty.trim() || Number(linkQty) <= 0 || !trigger)) {
        throw new Error("Isi Qty potong (>0) dan Waktu Potong Stok saat menautkan bahan.");
      }
      const payload = {
        modifier_group_id: mGroup,
        name: mName.trim(),
        price_delta: priceDelta.trim() || "0",
        linked_inventory_item_id: linkItemId || null,
        linked_qty_base: linkItemId ? linkQty.trim() : null,
        deduction_trigger: linkItemId ? (trigger || null) : null,
      };
      return mode === "edit" && modifierId
        ? updateModifier(auth, modifierId, payload)
        : createModifier(auth, payload);
    },
    onSuccess: () => {
      setIsDirty(false);
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers-summary"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifier-detail", activeTenantId, modifierId] });
      setFeedback({
        kind: "success",
        text: mode === "edit" ? "Modifier berhasil diperbarui." : "Modifier berhasil ditambahkan.",
      });
      if (mode === "create") router.push("/catalog?tab=modifiers");
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan modifier." }),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola modifier." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">Masuk ke Craftelist →</Link>
      </SurfaceCard>
    );
  }
  if (mode === "edit" && detailQuery.isLoading) return <SkeletonBlock className="h-72 w-full" />;
  if (mode === "edit" && detailQuery.isError) return <ErrorState message={detailQuery.error.message} onRetry={() => void detailQuery.refetch()} />;
  if (mode === "edit" && !detailQuery.isLoading && !existing) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Modifier tidak ditemukan" description="Opsi modifier mungkin telah dihapus." />
        <Link href="/catalog?tab=modifiers" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold">← Kembali ke Modifier</Link>
      </SurfaceCard>
    );
  }

  const groupName = (groupsQuery.data?.data ?? []).find((g) => g.id === mGroup)?.name ?? "-";

  return (
    <div
      ref={scrollRef}
      className={isFullscreen ? "fixed inset-0 z-50 space-y-4 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "space-y-4"}
    >
      <CatalogStickyBar
        backHref="/catalog?tab=modifiers"
        backLabel="Kembali ke Modifier"
        title={mode === "edit" ? `Edit Modifier: ${existing?.name ?? ""}` : "Tambah Opsi Modifier"}
        badgeLabel={linkItemId ? "Potong Stok" : "Tanpa Stok"}
        badgeTone={linkItemId ? "success" : "neutral"}
        isDirty={isDirty}
        isSaving={saveMut.isPending}
        canSave={perms.canManageCatalog}
        saveLabel={mode === "edit" ? "Simpan Perubahan" : "Simpan Modifier"}
        formId="modifier-form"
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        scrollContainerRef={scrollRef}
      />

      {groupsQuery.isError ? <ErrorState message={groupsQuery.error.message} onRetry={() => void groupsQuery.refetch()} /> : null}
      {catsQuery.isError ? <ErrorState message={catsQuery.error.message} onRetry={() => void catsQuery.refetch()} /> : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <form
        id="modifier-form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setFeedback(null);
          saveMut.mutate();
        }}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
      >
        <div ref={sidebarSync.leftRef} className="space-y-4">
          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-bold text-[var(--text)]">Detail Opsi Modifier</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <CraftSelect
                label="Grup Modifier *"
                value={mGroup}
                onChange={(v) => { setMGroup(v); markDirty(); }}
                placeholder="Pilih grup"
                options={(groupsQuery.data?.data ?? []).map((g) => ({ value: g.id, label: g.name }))}
              />
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Nama Opsi *</span>
                <input
                  value={mName}
                  onChange={(e) => { setMName(e.target.value); markDirty(); }}
                  placeholder="Contoh: Ekstra Keju"
                  required
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-normal"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span className="inline-flex items-center gap-1">
                  Tambahan Harga (Rp) *
                  <InfoTooltip title="Tambahan Harga" content="Modifier selalu menambah harga jual (≥ Rp 0). Diskon potongan dikelola melalui modul Promo & Voucher." />
                </span>
                <FormattedNumberInput
                  value={priceDelta}
                  onValueChange={(v) => { setPriceDelta(v); markDirty(); }}
                  required
                  className={NUM_INPUT}
                />
              </label>
              <div className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Tautan Bahan Stok (opsional)</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="flex min-h-10 flex-1 items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-left text-xs font-normal hover:border-[var(--primary)]"
                  >
                    <span className="truncate">{linkItemLabel || "Tanpa tautan stok"}</span>
                    <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  </button>
                  {linkItemId ? (
                    <button
                      type="button"
                      onClick={() => { setLinkItemId(""); setLinkItemLabel(""); setLinkUnitCode("unit"); setLinkUnitCost(null); setLinkQty(""); setTrigger(""); markDirty(); }}
                      aria-label="Lepas tautan bahan"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] hover:bg-[var(--surface-elevated)]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </div>
              {linkItemId ? (
                <>
                  <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                    <span>Qty Potong Stok ({linkUnitCode}) *</span>
                    <div className="relative">
                      <FormattedNumberInput
                        value={linkQty}
                        onValueChange={(v) => { setLinkQty(v); markDirty(); }}
                        required
                        className={`${NUM_INPUT} pr-12`}
                      />
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                        {linkUnitCode}
                      </span>
                    </div>
                  </label>
                  <CraftSelect
                    label="Waktu Potong Stok *"
                    value={trigger}
                    onChange={(v) => { setTrigger(v as DeductionTrigger); markDirty(); }}
                    placeholder="Pilih waktu"
                    options={TRIGGER_OPTIONS}
                  />
                </>
              ) : null}
            </div>
          </SurfaceCard>
        </div>

        <aside style={sidebarSync.asideStyle} className={`space-y-4 lg:sticky lg:top-20 lg:self-start ${sidebarSync.asideScrollCls}`}>
          <div ref={sidebarSync.asideContentRef} className="space-y-4">
            <ContextualGuideBanner
              compact
              storageKey="catalog-modifier-form"
              defaultOpen={!mName && !linkItemId}
              title="Panduan Opsi Add-On"
              summary="Tautkan bahan baku agar stok FEFO otomatis terpotong setiap kali pelanggan memilih topping ini."
              items={[
                { term: "Saat Produksi", description: "Cocok untuk topping yang dipanggang bersama adonan." },
                { term: "Saat Penjualan", description: "Cocok untuk glaze/saus/kemasan tambahan saat pesanan diserahkan." },
              ]}
            />

            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Modifier</h2>
                {perms.canViewCosts && isMarginEroded ? (
                  <StatusBadge label="Margin Erosi" tone="danger" dot />
                ) : (
                  <StatusBadge label={linkItemId ? "Potong Stok Aktif" : "Tanpa Potong Stok"} tone={linkItemId ? "success" : "neutral"} dot />
                )}
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Grup</dt><dd className="font-semibold">{groupName}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Nama</dt><dd className="font-semibold">{mName || "-"}</dd></div>
                <div className="flex justify-between gap-2 border-t border-[var(--border)] pt-2">
                  <dt className="text-[var(--text-muted)]">Tambahan Harga</dt>
                  <dd className="font-bold"><MoneyText value={priceDelta.trim() || "0"} /></dd>
                </div>
                {perms.canViewCosts && estCost !== null ? (
                  <>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--text-muted)]">Estimasi HPP Bahan</dt>
                      <dd className="font-mono font-semibold tabular-nums">{formatUnitCostRp(estCost)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--text-muted)]">Estimasi Laba Add-On</dt>
                      <dd className={`font-mono font-bold tabular-nums ${isMarginEroded ? "text-[var(--danger-fg)]" : "text-[var(--success-fg)]"}`}>
                        {formatUnitCostRp(estMargin ?? 0)}
                      </dd>
                    </div>
                  </>
                ) : null}
              </dl>
              <div className="flex flex-col gap-2 pt-1">
                {perms.canManageCatalog ? (
                  <ActionButton type="submit" disabled={saveMut.isPending || !mGroup} className="w-full justify-center">
                    {saveMut.isPending ? "Menyimpan..." : mode === "edit" ? "Simpan Perubahan" : "Simpan Modifier"}
                  </ActionButton>
                ) : null}
                <Link href="/catalog?tab=modifiers" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                  Batal
                </Link>
              </div>
            </SurfaceCard>
          </div>
        </aside>
      </form>

      <InventoryItemPickerModal
        open={pickerOpen}
        auth={auth}
        categories={catsQuery.data?.data ?? []}
        title="Pilih Bahan untuk Tautan Modifier"
        onClose={() => setPickerOpen(false)}
        onSelect={(item: InventoryItemDto) => {
          setLinkItemId(item.id);
          setLinkItemLabel(`${item.sku_code} — ${item.name}`);
          setLinkUnitCode(item.base_unit_code ?? "unit");
          setLinkUnitCost(item.cost_visible ? item.reference_unit_cost : null);
          markDirty();
          setPickerOpen(false);
        }}
      />
    </div>
  );
}
