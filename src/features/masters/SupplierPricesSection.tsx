"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  FeedbackBanner,
  Plus,
  RowActions,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listInventoryItems } from "@/lib/f3-api";
import {
  createSupplierItemPrice,
  deleteSupplierItemPrice,
  listSupplierItemPrices,
  updateSupplierItemPrice,
  type SupplierItemPriceDto,
} from "@/lib/product-studio-api";
import { formatRp, NUM_INPUT_CLS, TEXT_INPUT_CLS } from "@/features/plans/plan-helpers";

export function SupplierPricesSection({
  supplierId,
  auth,
}: {
  supplierId: string;
  auth: TenantAuthOptions;
}) {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierItemPriceDto | null>(null);
  const [delTarget, setDelTarget] = useState<SupplierItemPriceDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const [itemId, setItemId] = useState("");
  const [packSize, setPackSize] = useState("1000");
  const [packPrice, setPackPrice] = useState("");
  const [leadDays, setLeadDays] = useState("");
  const [moq, setMoq] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [notes, setNotes] = useState("");

  const quotesQ = useQuery({
    queryKey: ["tenant", "supplier-item-prices", auth.tenantId, supplierId],
    queryFn: () => listSupplierItemPrices(auth, { supplierId }),
    enabled: Boolean(auth.token && auth.tenantId && supplierId),
  });
  const itemsQ = useQuery({
    queryKey: ["tenant", "inventory-items", auth.tenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: modalOpen && Boolean(auth.token && auth.tenantId),
  });

  const openCreate = () => {
    setEditing(null);
    setItemId("");
    setPackSize("1000");
    setPackPrice("");
    setLeadDays("");
    setMoq("");
    setExpiresAt("");
    setIsActive(true);
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (q: SupplierItemPriceDto) => {
    setEditing(q);
    setItemId(q.inventory_item_id);
    setPackSize(q.pack_size_base_qty);
    setPackPrice(q.pack_price);
    setLeadDays(q.lead_time_days != null ? String(q.lead_time_days) : "");
    setMoq(q.moq_pack_qty ?? "");
    setExpiresAt(q.expires_at ?? "");
    setIsActive(q.is_active);
    setNotes(q.notes ?? "");
    setModalOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      if (!editing && !itemId) throw new Error("Pilih bahan terlebih dahulu.");
      if (!packPrice.trim() || Number(packPrice) < 0) throw new Error("Harga kemasan tidak valid.");
      if (!packSize.trim() || Number(packSize) <= 0) throw new Error("Isi kemasan wajib > 0.");
      if (!editing) {
        return createSupplierItemPrice(auth, {
          supplier_id: supplierId,
          inventory_item_id: itemId,
          pack_size_base_qty: packSize.trim(),
          pack_price: packPrice.trim(),
          lead_time_days: leadDays.trim() ? Number(leadDays) : undefined,
          moq_pack_qty: moq.trim() || undefined,
          expires_at: expiresAt.trim() || undefined,
          is_active: isActive,
          notes: notes.trim() || undefined,
        });
      }
      return updateSupplierItemPrice(auth, editing.id, {
        pack_size_base_qty: packSize.trim(),
        pack_price: packPrice.trim(),
        lead_time_days: leadDays.trim() ? Number(leadDays) : undefined,
        clear_lead_time: leadDays.trim() === "",
        moq_pack_qty: moq.trim() || undefined,
        clear_moq: moq.trim() === "",
        expires_at: expiresAt.trim() || undefined,
        clear_expires_at: expiresAt.trim() === "",
        is_active: isActive,
        notes: notes.trim() || undefined,
        clear_notes: notes.trim() === "",
      });
    },
    onSuccess: () => {
      setModalOpen(false);
      setFeedback({ kind: "success", text: editing ? "Penawaran diperbarui." : "Penawaran ditambahkan." });
      void qc.invalidateQueries({ queryKey: ["tenant", "supplier-item-prices"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "price-intel"] });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan." }),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteSupplierItemPrice(auth, id),
    onSuccess: () => {
      setDelTarget(null);
      setFeedback({ kind: "success", text: "Penawaran dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "supplier-item-prices"] });
    },
    onError: (err) => {
      setDelTarget(null);
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus." });
    },
  });

  const rows = quotesQ.data?.data ?? [];

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Penawaran Harga Bahan (Katalog Supplier)</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Digunakan oleh Product Studio &amp; Intelijen Harga 3-Lapis (khusus Owner). Harga dasar dihitung otomatis oleh server.
          </p>
        </div>
        <ActionButton type="button" variant="secondary" onClick={openCreate} className="min-h-9 gap-1.5">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Tambah Penawaran
        </ActionButton>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {quotesQ.isError ? <ErrorState message={quotesQ.error.message} onRetry={() => void quotesQ.refetch()} /> : null}

      <CraftTable<SupplierItemPriceDto & Record<string, unknown>>
        tableId="supplier-item-prices-table"
        tier="basic"
        language="id"
        data={rows as Array<SupplierItemPriceDto & Record<string, unknown>>}
        isLoading={quotesQ.isLoading}
        emptyMessage="Belum ada penawaran harga bahan dari pemasok ini."
        columns={[
          {
            key: "item_name",
            label_id: "Bahan",
            label_en: "Item",
            render: (_v, r) => (
              <div>
                <p className="text-xs font-semibold text-[var(--text)]">{r.item_name}</p>
                <p className="font-mono text-[10px] text-[var(--text-muted)]">{r.item_sku_code}</p>
              </div>
            ),
          },
          {
            key: "pack_price",
            label_id: "Harga Kemasan",
            label_en: "Pack Price",
            align: "right",
            render: (_v, r) => (
              <span className="font-mono text-xs tabular-nums">
                {formatRp(r.pack_price)} / {r.pack_size_base_qty} {r.base_unit_code}
              </span>
            ),
          },
          {
            key: "unit_price_base",
            label_id: "Harga / Unit Dasar",
            label_en: "Unit Price",
            align: "right",
            render: (_v, r) => (
              <span className="font-mono text-xs font-bold tabular-nums text-[var(--primary)]">
                {formatRp(r.unit_price_base)}/{r.base_unit_code}
              </span>
            ),
          },
          {
            key: "is_active",
            label_id: "Status",
            label_en: "Status",
            render: (_v, r) => (
              <StatusBadge
                label={r.is_expired ? "Kedaluwarsa" : r.is_active ? "Aktif" : "Nonaktif"}
                tone={r.is_expired ? "danger" : r.is_active ? "success" : "neutral"}
                dot
              />
            ),
          },
        ]}
        actions={(row) => (
          <RowActions
            onEdit={() => openEdit(row)}
            editLabel="Edit penawaran"
            onDelete={() => setDelTarget(row)}
            deleteLabel="Hapus penawaran"
          />
        )}
      />

      <DetailDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-lg"
        title={editing ? "Edit Penawaran Harga" : "Tambah Penawaran Harga"}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="space-y-3"
        >
          {itemsQ.isError ? <ErrorState message={itemsQ.error.message} onRetry={() => void itemsQ.refetch()} /> : null}
          {!editing ? (
            <CraftSelect
              id="quote-item"
              label="Pilih Bahan *"
              value={itemId}
              onChange={setItemId}
              placeholder="Pilih bahan baku atau kemasan..."
              options={(itemsQ.data?.data ?? [])
                .filter((i) => i.item_type !== "FINISHED_GOOD" && i.item_type !== "SUB_RECIPE")
                .map((i) => ({ value: i.id, label: `${i.sku_code} — ${i.name}` }))}
            />
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold">
              <span>Isi Kemasan (satuan dasar) *</span>
              <input required value={packSize} onChange={(e) => setPackSize(e.target.value)} className={NUM_INPUT_CLS} />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>Harga Kemasan (Rp) *</span>
              <input required value={packPrice} onChange={(e) => setPackPrice(e.target.value)} className={NUM_INPUT_CLS} />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>MOQ (pack)</span>
              <input value={moq} onChange={(e) => setMoq(e.target.value)} className={NUM_INPUT_CLS} />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>Lead Time (hari)</span>
              <input type="number" min={0} value={leadDays} onChange={(e) => setLeadDays(e.target.value)} className={NUM_INPUT_CLS} />
            </label>
          </div>
          <label className="block space-y-1 text-xs font-semibold">
            <span>Berlaku s.d. (opsional)</span>
            <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={TEXT_INPUT_CLS} />
          </label>
          <label className="block space-y-1 text-xs font-semibold">
            <span>Catatan</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className={TEXT_INPUT_CLS} />
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            <span>Penawaran aktif</span>
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="h-10 rounded-xl border border-[var(--border)] px-4 text-xs font-semibold">Batal</button>
            <ActionButton type="submit" disabled={saveMut.isPending} className="h-10">
              {saveMut.isPending ? "Menyimpan..." : "Simpan Penawaran"}
            </ActionButton>
          </div>
        </form>
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(delTarget)}
        title={`Hapus penawaran ${delTarget?.item_name ?? ""}?`}
        description="Penawaran yang sedang dipilih pada rencana produk aktif tidak dapat dihapus."
        confirmLabel={delMut.isPending ? "Menghapus..." : "Hapus"}
        onCancel={() => setDelTarget(null)}
        onConfirm={() => delTarget && delMut.mutate(delTarget.id)}
      />
    </SurfaceCard>
  );
}
