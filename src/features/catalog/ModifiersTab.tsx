"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  MoneyText,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  createModifier,
  createModifierGroup,
  listInventoryItems,
  listModifierGroups,
  listModifiers,
  type DeductionTrigger,
  type ModifierDto,
  type SelectionMode,
} from "@/lib/f3-api";

type ModifierRow = ModifierDto & Record<string, unknown>;

const MODE_OPTIONS = [
  { value: "SINGLE", label: "Pilih Satu" },
  { value: "MULTI", label: "Pilih Banyak" },
];

const TRIGGER_OPTIONS = [
  { value: "ON_PRODUCTION", label: "Saat Produksi" },
  { value: "ON_SALE_FULFILLMENT", label: "Saat Penjualan" },
];

const TRIGGER_LABELS: Record<string, string> = {
  ON_PRODUCTION: "Saat Produksi",
  ON_SALE_FULFILLMENT: "Saat Penjualan",
};

export function ModifiersTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [gName, setGName] = useState("");
  const [mode, setMode] = useState<SelectionMode>("MULTI");
  const [mGroup, setMGroup] = useState("");
  const [mName, setMName] = useState("");
  const [priceDelta, setPriceDelta] = useState("0");
  const [linkItem, setLinkItem] = useState("");
  const [linkQty, setLinkQty] = useState("");
  const [trigger, setTrigger] = useState<DeductionTrigger | "">("");
  const [msg, setMsg] = useState<string | null>(null);

  const groupsQuery = useQuery({
    queryKey: ["tenant", "modifier-groups", auth.tenantId],
    queryFn: () => listModifierGroups(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const modsQuery = useQuery({
    queryKey: ["tenant", "modifiers", auth.tenantId],
    queryFn: () => listModifiers(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", auth.tenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const addGroupMut = useMutation({
    mutationFn: () =>
      createModifierGroup(auth, {
        name: gName.trim(),
        selection_mode: mode,
        min_select: 0,
        max_select: mode === "SINGLE" ? 1 : 5,
        is_required: false,
      }),
    onSuccess: () => {
      setGName("");
      setMsg("Grup modifier berhasil dibuat.");
      void qc.invalidateQueries({ queryKey: ["tenant", "modifier-groups"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal membuat grup."),
  });

  const addModMut = useMutation({
    mutationFn: () =>
      createModifier(auth, {
        modifier_group_id: mGroup || groupsQuery.data?.data[0]?.id || "",
        name: mName.trim(),
        price_delta: priceDelta.trim() || "0",
        linked_inventory_item_id: linkItem || null,
        linked_qty_base: linkItem ? linkQty.trim() : null,
        deduction_trigger: linkItem ? trigger || null : null,
      }),
    onSuccess: () => {
      setMName("");
      setPriceDelta("0");
      setLinkItem("");
      setLinkQty("");
      setTrigger("");
      setMsg("Modifier berhasil ditambahkan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal membuat modifier."),
  });

  const modifiers = modsQuery.data?.data ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-bold text-[var(--text)]">Tambah Grup Modifier</h2>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setMsg(null);
              addGroupMut.mutate();
            }}
            className="flex flex-wrap items-end gap-2"
          >
            <input value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Nama grup (mis. Topping Ekstra)" required className="min-h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            <CraftSelect value={mode} onChange={(v) => setMode(v as SelectionMode)} className="w-36" options={MODE_OPTIONS} />
            <ActionButton type="submit" disabled={addGroupMut.isPending} className="min-h-10">+ Tambah Grup</ActionButton>
          </form>
        </SurfaceCard>

        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-bold text-[var(--text)]">Tambah Opsi Modifier</h2>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setMsg(null);
              addModMut.mutate();
            }}
            className="grid gap-2.5 sm:grid-cols-2"
          >
            <CraftSelect
              value={mGroup || groupsQuery.data?.data[0]?.id || ""}
              onChange={setMGroup}
              placeholder="Pilih grup"
              options={(groupsQuery.data?.data ?? []).map((g) => ({ value: g.id, label: g.name }))}
            />
            <input value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Nama modifier" required className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            <input value={priceDelta} onChange={(e) => setPriceDelta(e.target.value)} placeholder="Tambahan harga (Rp)" required className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            <CraftSelect
              value={linkItem}
              onChange={setLinkItem}
              placeholder="Tanpa tautan stok"
              options={[
                { value: "", label: "Tanpa tautan stok" },
                ...(itemsQuery.data?.data ?? []).map((i) => ({ value: i.id, label: `${i.sku_code} — ${i.name}` })),
              ]}
            />
            {linkItem ? (
              <>
                <input value={linkQty} onChange={(e) => setLinkQty(e.target.value)} placeholder="Qty potong stok (>0)" required className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
                <CraftSelect
                  value={trigger}
                  onChange={(v) => setTrigger(v as DeductionTrigger)}
                  placeholder="Waktu potong stok"
                  options={TRIGGER_OPTIONS}
                />
              </>
            ) : null}
            <ActionButton type="submit" disabled={addModMut.isPending || (groupsQuery.data?.data.length ?? 0) === 0} className="min-h-10 sm:col-span-2">
              Simpan Modifier
            </ActionButton>
          </form>
        </SurfaceCard>
      </div>
      {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}

      {modsQuery.isError ? <ErrorState message={modsQuery.error.message} onRetry={() => void modsQuery.refetch()} /> : null}

      <CraftTable<ModifierRow>
        tableId="tenant-modifiers-table"
        tier="enterprise"
        language="id"
        data={modifiers as ModifierRow[]}
        isLoading={modsQuery.isLoading}
        searchPlaceholder="Cari nama modifier..."
        emptyMessage="Belum ada modifier. Buat grup modifier lalu tambahkan opsi tambahan."
        enableColumnToggle
        onRefresh={() => void modsQuery.refetch()}
        columns={[
          {
            key: "name",
            label_id: "Nama Opsi",
            label_en: "Option Name",
            sortable: true,
            render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span>,
          },
          {
            key: "deduction_trigger",
            label_id: "Pemotongan Stok",
            label_en: "Stock Trigger",
            sortable: true,
            render: (v) => {
              const key = v ? String(v) : "";
              return (
                <StatusBadge
                  label={key ? (TRIGGER_LABELS[key] ?? key) : "Tanpa Potong Stok"}
                  tone={key ? "success" : "neutral"}
                  dot={Boolean(key)}
                />
              );
            },
          },
          {
            key: "linked_qty_base",
            label_id: "Qty Potong",
            label_en: "Qty",
            align: "right",
            render: (v) => <span className="font-mono text-xs tabular-nums">{v ? String(v) : "—"}</span>,
          },
          {
            key: "price_delta",
            label_id: "Tambahan Harga",
            label_en: "Price Delta",
            align: "right",
            sortable: true,
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
        ]}
      />
    </div>
  );
}
