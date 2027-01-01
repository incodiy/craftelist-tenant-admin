"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { ActionButton, DetailDrawer } from "@craftelist/ui/primitives";
import { InventoryItemPickerModal } from "@/components/InventoryItemPickerModal";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { InventoryItemDto, MasterRefItem } from "@/lib/f3-api";
import { cloneRecipe, type RecipeDto } from "@/lib/recipes-api";
import { RECIPE_OUTPUT_TYPE_OPTIONS } from "./recipe-utils";

interface RecipeCloneModalProps {
  source: RecipeDto | null;
  auth: TenantAuthOptions;
  categories: MasterRefItem[];
  onClose: () => void;
  onCloned: () => void;
  onError: (msg: string) => void;
}

export function RecipeCloneModal({
  source,
  auth,
  categories,
  onClose,
  onCloned,
  onError,
}: RecipeCloneModalProps) {
  const [cloneName, setCloneName] = useState("");
  const [targetItem, setTargetItem] = useState<InventoryItemDto | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (source) {
      setCloneName(`${source.name} (Salinan)`);
      setTargetItem(null);
    }
  }, [source]);

  const cloneMut = useMutation({
    mutationFn: () =>
      cloneRecipe(auth, source?.id ?? "", {
        new_name: cloneName.trim(),
        target_output_inventory_item_id:
          targetItem?.id ?? source?.output_inventory_item_id ?? "",
      }),
    onSuccess: onCloned,
    onError: (err) =>
      onError(err instanceof Error ? err.message : "Gagal menduplikasi resep."),
  });

  return (
    <>
      <DetailDrawer
        open={Boolean(source)}
        onClose={onClose}
        variant="modal"
        maxWidthClass="max-w-md"
        title="Duplikasi Resep"
        subtitle="Salin seluruh bahan, sub-resep, overhead & susut panggang ke item output pilihan."
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            cloneMut.mutate();
          }}
          className="space-y-3"
        >
          <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
            <span>Nama Resep Baru *</span>
            <input
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              required
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-normal"
            />
          </label>
          <div className="space-y-1">
            <span className="block text-xs font-semibold text-[var(--text)]">
              Target Item Output
            </span>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3 py-2 text-xs">
              <span className="truncate font-semibold text-[var(--text)]">
                {targetItem
                  ? `${targetItem.sku_code} — ${targetItem.name}`
                  : source
                    ? `${source.output_item_sku} — ${source.output_item_name}`
                    : "Pilih target"}
              </span>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => setPickerOpen(true)}
                className="min-h-8 px-2.5 text-[11px]"
              >
                Pilih
              </ActionButton>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={onClose}>
              Batal
            </ActionButton>
            <ActionButton type="submit" disabled={cloneMut.isPending}>
              {cloneMut.isPending ? "Menyalin..." : "Duplikasi"}
            </ActionButton>
          </div>
        </form>
      </DetailDrawer>

      <InventoryItemPickerModal
        open={pickerOpen}
        auth={auth}
        categories={categories}
        excludeType=""
        typeFilterOptions={RECIPE_OUTPUT_TYPE_OPTIONS}
        title="Pilih Item Output Tujuan"
        onClose={() => setPickerOpen(false)}
        onSelect={setTargetItem}
      />
    </>
  );
}
