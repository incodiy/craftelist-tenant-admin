"use client";

import { useEffect, useState } from "react";
import { ActionButton, DetailDrawer, StatusBadge } from "@craftelist/ui/primitives";
import type { ProductDto, ProductVariantDto } from "@/lib/f3-api";
import type { ProductModifierGroupWithItems } from "@/lib/pos-api";
import {
  formatDecimalRupiah,
  formatScaledRupiah,
  parseDecimalToScaled,
  validateModifierSelection,
  type PosCartModifier,
} from "./pos-utils";

export function PosModifierModal({
  open,
  product,
  variant,
  groups,
  onClose,
  onConfirm,
}: {
  open: boolean;
  product: ProductDto | null;
  variant: ProductVariantDto | null;
  groups: ProductModifierGroupWithItems[];
  onClose: () => void;
  onConfirm: (modifiers: PosCartModifier[], notes: string) => void;
}) {
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [notes, setNotes] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelected({});
    setNotes("");
    setValidationError(null);
  }, [open, variant?.id]);

  if (!product || !variant) return null;

  const pickedModifiers: PosCartModifier[] = [];
  for (const g of groups) {
    const ids = selected[g.id] ?? [];
    for (const m of g.modifiers) {
      if (ids.includes(m.id)) {
        pickedModifiers.push({ id: m.id, name: m.name, priceDelta: m.price_delta });
      }
    }
  }
  const unitTotal =
    parseDecimalToScaled(variant.selling_price) +
    pickedModifiers.reduce((acc, m) => acc + parseDecimalToScaled(m.priceDelta), BigInt(0));

  function toggle(g: ProductModifierGroupWithItems, modId: string) {
    setValidationError(null);
    setSelected((prev) => {
      const cur = prev[g.id] ?? [];
      if (g.selection_mode === "SINGLE") {
        return { ...prev, [g.id]: cur.includes(modId) && !g.is_required ? [] : [modId] };
      }
      if (cur.includes(modId)) {
        return { ...prev, [g.id]: cur.filter((id) => id !== modId) };
      }
      if (g.max_select > 0 && cur.length >= g.max_select) {
        return prev;
      }
      return { ...prev, [g.id]: [...cur, modId] };
    });
  }

  function submit() {
    const check = validateModifierSelection(groups, selected);
    if (!check.valid) {
      setValidationError(check.error);
      return;
    }
    onConfirm(pickedModifiers, notes.trim());
  }

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-lg"
      title={`Opsi — ${product.name}`}
      subtitle={`${variant.name} (${variant.sku_code}) · ${formatDecimalRupiah(variant.selling_price)}`}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div className="text-xs">
            <span className="text-[var(--text-muted)]">Harga per item: </span>
            <span className="font-mono font-bold text-[var(--primary)] tabular-nums">
              {formatScaledRupiah(unitTotal)}
            </span>
          </div>
          <div className="flex gap-2">
            <ActionButton type="button" variant="secondary" onClick={onClose}>
              Batal
            </ActionButton>
            <ActionButton type="button" onClick={submit}>
              + Tambah ke Keranjang
            </ActionButton>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {validationError ? (
          <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger-fg)]">
            {validationError}
          </div>
        ) : null}

        {groups.map((g) => {
          const picked = selected[g.id] ?? [];
          return (
            <div key={g.id} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[var(--text)]">{g.name}</div>
                <div className="flex items-center gap-1.5">
                  <StatusBadge
                    label={g.is_required ? "Wajib" : "Opsional"}
                    tone={g.is_required ? "warning" : "neutral"}
                  />
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {g.selection_mode === "SINGLE"
                      ? "Pilih 1"
                      : `Min ${g.min_select} / Maks ${g.max_select || "∞"}`}
                  </span>
                </div>
              </div>
              <div className="grid gap-1.5">
                {g.modifiers.map((m) => {
                  const isOn = picked.includes(m.id);
                  const delta = parseDecimalToScaled(m.price_delta);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggle(g, m.id)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                        isOn
                          ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--text)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]"
                      }`}
                    >
                      <span className="font-medium">{m.name}</span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {delta > BigInt(0) ? `+${formatScaledRupiah(delta)}` : "Gratis"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-[var(--text)]">Catatan Khusus (opsional)</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Mis. Tanpa topping kacang, potong 8 bagian..."
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3"
          />
        </label>
      </div>
    </DetailDrawer>
  );
}
