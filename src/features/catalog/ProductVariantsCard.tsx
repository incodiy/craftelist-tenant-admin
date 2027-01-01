"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  MoneyText,
  RowActions,
  Search,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { InventoryItemPickerModal } from "@/components/InventoryItemPickerModal";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { InventoryItemDto, MasterRefItem } from "@/lib/inventory-items-api";
import {
  createProductVariant,
  deleteProductVariant,
  updateProductVariant,
  type FulfillmentMode,
  type ProductVariantDto,
} from "@/lib/products-api";
import { FULFILLMENT_MODE_LABELS } from "./catalog-utils";

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums";

export function ProductVariantsCard({
  auth,
  productId,
  variants,
  categories,
  canViewCosts,
  canManageCatalog,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  productId: string;
  variants: ProductVariantDto[];
  categories: MasterRefItem[];
  canViewCosts: boolean;
  canManageCatalog: boolean;
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<ProductVariantDto | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [barcode, setBarcode] = useState("");
  const [weightGram, setWeightGram] = useState("");
  const [linkedItem, setLinkedItem] = useState("");
  const [linkedItemLabel, setLinkedItemLabel] = useState("");
  const [mode, setMode] = useState<FulfillmentMode>("HYBRID");
  const [price, setPrice] = useState("");
  const [poWeight, setPoWeight] = useState("1");
  const [prepMinutes, setPrepMinutes] = useState("0");
  const [poLeadHours, setPoLeadHours] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [delTarget, setDelTarget] = useState<ProductVariantDto | null>(null);

  const resetForm = () => {
    setEditing(null);
    setFormOpen(false);
    setSku("");
    setName("");
    setBarcode("");
    setWeightGram("");
    setLinkedItem("");
    setLinkedItemLabel("");
    setMode("HYBRID");
    setPrice("");
    setPoWeight("1");
    setPrepMinutes("0");
    setPoLeadHours("0");
    setIsActive(true);
  };

  const openEdit = (v: ProductVariantDto) => {
    setEditing(v);
    setSku(v.sku_code);
    setName(v.name);
    setBarcode(v.barcode ?? "");
    setWeightGram(v.weight_gram ?? "");
    setLinkedItem(v.linked_inventory_item_id);
    setLinkedItemLabel(`SKU tertaut: ${v.sku_code}`);
    setMode(v.product_fulfillment_mode);
    setPrice(v.selling_price);
    setPoWeight(String(v.po_quota_weight));
    setPrepMinutes(String(v.prep_time_minutes ?? 0));
    setPoLeadHours(String(v.po_lead_time_hours ?? 0));
    setIsActive(v.is_active);
    setFormOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      if (!linkedItem) throw new Error("Pilih item persediaan tertaut untuk varian ini.");
      const prepVal = Math.max(0, Math.min(1440, Math.floor(Number(prepMinutes) || 0)));
      const leadVal = Math.max(0, Math.min(720, Math.floor(Number(poLeadHours) || 0)));
      return editing
        ? updateProductVariant(auth, productId, editing.id, {
            sku_code: sku.trim(),
            name: name.trim(),
            barcode: barcode.trim() || undefined,
            clear_barcode: !barcode.trim(),
            weight_gram: weightGram.trim() || undefined,
            clear_weight_gram: !weightGram.trim(),
            linked_inventory_item_id: linkedItem,
            product_fulfillment_mode: mode,
            po_quota_weight: Math.max(1, Number(poWeight) || 1),
            selling_price: price.trim(),
            prep_time_minutes: prepVal,
            po_lead_time_hours: leadVal,
            is_active: isActive,
          })
        : createProductVariant(auth, productId, {
            sku_code: sku.trim(),
            name: name.trim(),
            barcode: barcode.trim() || undefined,
            weight_gram: weightGram.trim() || undefined,
            linked_inventory_item_id: linkedItem,
            product_fulfillment_mode: mode,
            po_quota_weight: Math.max(1, Number(poWeight) || 1),
            selling_price: price.trim(),
            prep_time_minutes: prepVal,
            po_lead_time_hours: leadVal,
          });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "product-detail", auth.tenantId, productId] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products-summary"] });
      onFeedback({ kind: "success", text: editing ? "Varian berhasil diperbarui." : "Varian baru berhasil ditambahkan." });
      resetForm();
    },
    onError: (err) => onFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan varian." }),
  });

  const delMut = useMutation({
    mutationFn: (vid: string) => deleteProductVariant(auth, productId, vid),
    onSuccess: () => {
      setDelTarget(null);
      void qc.invalidateQueries({ queryKey: ["tenant", "product-detail", auth.tenantId, productId] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products-summary"] });
      onFeedback({ kind: "success", text: "Varian berhasil dihapus." });
    },
    onError: (err) => {
      setDelTarget(null);
      onFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus varian." });
    },
  });

  return (
    <SurfaceCard className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[var(--text)]">Varian SKU, Barcode &amp; Harga Jual</h2>
        {canManageCatalog && !formOpen ? (
          <ActionButton type="button" variant="secondary" onClick={() => { resetForm(); setFormOpen(true); }}>
            + Tambah Varian
          </ActionButton>
        ) : null}
      </div>

      <div className="space-y-2">
        {variants.map((v) => (
          <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3 py-2.5 text-xs">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono font-bold text-[var(--primary)]">{v.sku_code}</span>
                <span className="font-semibold text-[var(--text)]">{v.name}</span>
                <StatusBadge label={v.is_active ? "Aktif" : "Nonaktif"} tone={v.is_active ? "success" : "neutral"} dot />
                {canViewCosts && v.is_margin_eroded ? <StatusBadge label="Margin Erosi" tone="danger" dot /> : null}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {FULFILLMENT_MODE_LABELS[v.product_fulfillment_mode] ?? v.product_fulfillment_mode} · Bobot PO {v.po_quota_weight}
                {(v.prep_time_minutes ?? 0) > 0 ? ` · Saji ±${v.prep_time_minutes} mnt` : " · Siap saji"}
                {(v.po_lead_time_hours ?? 0) > 0 ? ` · Lead PO ${v.po_lead_time_hours} jam` : ""}
                {v.barcode ? ` · Barcode: ${v.barcode}` : ""}
                {v.weight_gram ? ` · ${v.weight_gram} gr` : ""}
              </p>
              {canViewCosts && v.live_hpp_murni_low ? (
                <p className="text-[11px] text-[var(--text-muted)]">
                  HPP Simulasi Aktif: <MoneyText value={v.live_hpp_murni_low} className="font-mono text-[11px] font-semibold" />
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-3">
              <MoneyText value={v.selling_price} />
              <RowActions
                onEdit={canManageCatalog ? () => openEdit(v) : undefined}
                editLabel="Edit varian"
                onDelete={canManageCatalog ? () => setDelTarget(v) : undefined}
                deleteLabel="Hapus varian"
                deleteDisabled={delMut.isPending}
              />
            </div>
          </div>
        ))}
      </div>

      {formOpen && canManageCatalog ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="space-y-3 rounded-xl border border-[var(--primary)]/30 bg-[var(--surface)] p-3.5"
        >
          <p className="text-xs font-bold text-[var(--text)]">{editing ? `Edit Varian ${editing.sku_code}` : "Varian SKU Baru"}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>SKU Varian *</span>
              <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Mis. BCG-REG" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--text)]" />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Nama Varian *</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mis. Reguler" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]" />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Harga Jual (Rp) *</span>
              <FormattedNumberInput value={price} onValueChange={setPrice} placeholder="55.000" required className={NUM_INPUT} />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Bobot Kuota PO</span>
              <FormattedNumberInput allowDecimal={false} value={poWeight} onValueChange={setPoWeight} className={NUM_INPUT} />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Barcode (opsional)</span>
              <input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Scan / ketik EAN-13..." className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--text)]" />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Berat Bersih (gr, opsional)</span>
              <FormattedNumberInput value={weightGram} onValueChange={setWeightGram} placeholder="Mis. 450" className={NUM_INPUT} />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Estimasi Waktu Saji (menit)</span>
              <FormattedNumberInput allowDecimal={false} value={prepMinutes} onValueChange={setPrepMinutes} placeholder="0 = siap saji" className={NUM_INPUT} />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Lead Time Pre-Order (jam)</span>
              <FormattedNumberInput allowDecimal={false} value={poLeadHours} onValueChange={setPoLeadHours} placeholder="Mis. 24" className={NUM_INPUT} />
            </label>
            <CraftSelect label="Mode Pemenuhan" value={mode} onChange={(v) => setMode(v as FulfillmentMode)} options={(Object.keys(FULFILLMENT_MODE_LABELS) as FulfillmentMode[]).map((k) => ({ value: k, label: FULFILLMENT_MODE_LABELS[k] }))} />
            <div className="space-y-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Item Persediaan Tertaut *</span>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-left text-xs font-normal text-[var(--text)] hover:border-[var(--primary)]"
              >
                <span className="truncate">{linkedItemLabel || "Pilih dari tabel item..."}</span>
                <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            </div>
          </div>
          {editing ? (
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="accent-[var(--primary)]" />
              Varian aktif dijual
            </label>
          ) : null}
          <div className="flex gap-2">
            <ActionButton type="submit" disabled={saveMut.isPending || !linkedItem}>{saveMut.isPending ? "Menyimpan..." : "Simpan Varian"}</ActionButton>
            <ActionButton type="button" variant="secondary" onClick={resetForm}>Batal</ActionButton>
          </div>
        </form>
      ) : null}

      <InventoryItemPickerModal
        open={pickerOpen}
        auth={auth}
        categories={categories}
        excludeType={undefined}
        title="Pilih Item Persediaan Tertaut untuk Varian"
        onClose={() => setPickerOpen(false)}
        onSelect={(item: InventoryItemDto) => {
          setLinkedItem(item.id);
          setLinkedItemLabel(`${item.sku_code} — ${item.name}`);
          setPickerOpen(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(delTarget)}
        title={`Hapus Varian "${delTarget?.sku_code ?? ""}"?`}
        description="Varian hanya dapat dihapus bila tidak ada pesanan aktif yang belum selesai."
        confirmLabel="Hapus"
        danger
        loading={delMut.isPending}
        onCancel={() => setDelTarget(null)}
        onConfirm={() => delTarget && delMut.mutate(delTarget.id)}
      />
    </SurfaceCard>
  );
}
