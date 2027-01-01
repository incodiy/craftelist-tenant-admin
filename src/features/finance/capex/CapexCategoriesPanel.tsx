"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  RowActions,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  createCapexCategory,
  deleteCapexCategory,
  updateCapexCategory,
  type CapexCategoryDto,
} from "@/lib/capex-api";
import { stripDecimalZeros } from "@/lib/capex-utils";

type CatRow = CapexCategoryDto & Record<string, unknown>;

export function CapexCategoriesPanel({
  auth,
  categories,
  canManage,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  categories: CapexCategoryDto[];
  canManage: boolean;
  onFeedback: (fb: SettingsFeedbackState) => void;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<CapexCategoryDto | null>(null);
  const [delTarget, setDelTarget] = useState<CapexCategoryDto | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [life, setLife] = useState("36");
  const [salvagePct, setSalvagePct] = useState("0");

  const resetForm = () => {
    setEditing(null);
    setCode("");
    setName("");
    setLife("36");
    setSalvagePct("0");
  };

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? updateCapexCategory(auth, editing.id, {
            code: code.trim().toUpperCase(),
            name: name.trim(),
            default_useful_life_months: life.trim() ? Number(life) : undefined,
            clear_useful_life: !life.trim(),
            default_salvage_pct: salvagePct.trim() || "0",
          })
        : createCapexCategory(auth, {
            code: code.trim().toUpperCase(),
            name: name.trim(),
            default_useful_life_months: life.trim() ? Number(life) : null,
            default_salvage_pct: salvagePct.trim() || "0",
          }),
    onSuccess: () => {
      resetForm();
      onFeedback({ kind: "success", text: editing ? "Kategori aset diperbarui." : "Kategori aset baru ditambahkan." });
      void qc.invalidateQueries({ queryKey: ["finance", "capex-categories"] });
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
      void qc.invalidateQueries({ queryKey: ["finance", "capex-summary"] });
    },
    onError: (e) => onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan kategori." }),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteCapexCategory(auth, id),
    onSuccess: () => {
      setDelTarget(null);
      onFeedback({ kind: "success", text: "Kategori aset dihapus." });
      void qc.invalidateQueries({ queryKey: ["finance", "capex-categories"] });
    },
    onError: (e) => {
      setDelTarget(null);
      onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus kategori." });
    },
  });

  const columns: CraftTableProps<CatRow>["columns"] = [
    { key: "code", label_id: "Kode", label_en: "Code", render: (v) => <span className="font-mono text-xs font-semibold">{String(v)}</span> },
    { key: "name", label_id: "Nama Kategori", label_en: "Name", sortable: true },
    {
      key: "default_useful_life_months",
      label_id: "Umur Default",
      label_en: "Default Life",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{v ? `${String(v)} bln` : "—"}</span>,
    },
    {
      key: "default_salvage_pct",
      label_id: "Residu Default",
      label_en: "Salvage %",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{stripDecimalZeros(String(v ?? "0"))}%</span>,
    },
    {
      key: "active_asset_count",
      label_id: "Dipakai",
      label_en: "Used By",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{String(v ?? 0)} aset</span>,
    },
    {
      key: "is_active",
      label_id: "Status",
      label_en: "Status",
      render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} />,
    },
  ];

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    saveMut.mutate();
  };
  const inputCls = "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none";

  return (
    <div className="space-y-4">
      {canManage ? (
        <SurfaceCard className="p-4">
          <form onSubmit={onSubmit} className="grid gap-3 md:grid-cols-[120px_minmax(0,1fr)_130px_130px_auto] md:items-end">
            <label className="space-y-1 text-xs font-semibold">
              <span>Kode *</span>
              <input required maxLength={40} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MESIN" className={`${inputCls} font-mono`} />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>Nama Kategori *</span>
              <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Mesin Berat Produksi" className={inputCls} />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>Umur (Bln)</span>
              <input type="number" min="1" max="600" value={life} onChange={(e) => setLife(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>Residu (%)</span>
              <input type="number" min="0" max="100" step="0.1" value={salvagePct} onChange={(e) => setSalvagePct(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
            </label>
            <div className="flex gap-2">
              {editing ? <ActionButton variant="secondary" onClick={resetForm}>Batal</ActionButton> : null}
              <ActionButton type="submit" disabled={saveMut.isPending}>
                {saveMut.isPending ? "Menyimpan..." : editing ? "Perbarui" : "+ Tambah"}
              </ActionButton>
            </div>
          </form>
        </SurfaceCard>
      ) : null}

      <SurfaceCard className="p-4">
        <CraftTable<CatRow>
          tableId="capex-categories-table"
          tier="enterprise"
          language="id"
          data={categories as CatRow[]}
          columns={columns}
          enableRowDuplicate={false}
          enableAuditDrawer={false}
          emptyMessage="Belum ada kategori aset CapEx."
          actions={
            canManage
              ? (row) => (
                  <RowActions
                    onEdit={() => {
                      setEditing(row);
                      setCode(row.code);
                      setName(row.name);
                      setLife(row.default_useful_life_months ? String(row.default_useful_life_months) : "");
                      setSalvagePct(stripDecimalZeros(row.default_salvage_pct));
                    }}
                    editLabel={`Edit ${row.name}`}
                    onDelete={() => setDelTarget(row)}
                    deleteLabel={`Hapus ${row.name}`}
                    deleteDisabled={delMut.isPending || row.active_asset_count > 0}
                  />
                )
              : undefined
          }
        />
      </SurfaceCard>

      <ConfirmDialog
        open={Boolean(delTarget)}
        title="Hapus Kategori CapEx?"
        description={delTarget ? `Kategori "${delTarget.name}" akan dinonaktifkan dari pilihan form.` : ""}
        confirmLabel="Ya, Hapus"
        danger
        loading={delMut.isPending}
        onCancel={() => setDelTarget(null)}
        onConfirm={() => delTarget && delMut.mutate(delTarget.id)}
      />
    </div>
  );
}
