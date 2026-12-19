"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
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
  type SelectionMode,
} from "@/lib/f3-api";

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
      setMsg("Grup modifier dibuat.");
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
        deduction_trigger: linkItem ? (trigger || null) : null,
      }),
    onSuccess: () => {
      setMName("");
      setPriceDelta("0");
      setLinkItem("");
      setLinkQty("");
      setTrigger("");
      setMsg("Modifier ditambahkan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal membuat modifier."),
  });

  function submitGroup(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    addGroupMut.mutate();
  }

  function submitMod(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    addModMut.mutate();
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <SurfaceCard>
          <h2 className="text-base font-semibold">Tambah Grup Modifier</h2>
          <form onSubmit={submitGroup} className="mt-3 flex flex-wrap gap-2">
            <input value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Nama grup (mis. Topping Ekstra)" required className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
            <select value={mode} onChange={(e) => setMode(e.target.value as SelectionMode)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
              <option value="SINGLE">SINGLE</option>
              <option value="MULTI">MULTI</option>
            </select>
            <ActionButton type="submit" disabled={addGroupMut.isPending}>Tambah Grup</ActionButton>
          </form>
        </SurfaceCard>

        <SurfaceCard>
          <h2 className="text-base font-semibold">Tambah Item Modifier</h2>
          <form onSubmit={submitMod} className="mt-3 grid gap-2 sm:grid-cols-2">
            <select value={mGroup || groupsQuery.data?.data[0]?.id || ""} onChange={(e) => setMGroup(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <input value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Nama modifier" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
            <input value={priceDelta} onChange={(e) => setPriceDelta(e.target.value)} placeholder="Tambahan harga (Rp)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
            <select value={linkItem} onChange={(e) => setLinkItem(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
              <option value="">Tanpa tautan stok</option>
              {(itemsQuery.data?.data ?? []).map((i) => (
                <option key={i.id} value={i.id}>{i.sku_code} — {i.name}</option>
              ))}
            </select>
            {linkItem ? (
              <>
                <input value={linkQty} onChange={(e) => setLinkQty(e.target.value)} placeholder="Qty potong stok (>0)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
                <select value={trigger} onChange={(e) => setTrigger(e.target.value as DeductionTrigger)} required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
                  <option value="">Pilih deduction trigger</option>
                  <option value="ON_PRODUCTION">ON_PRODUCTION</option>
                  <option value="ON_SALE_FULFILLMENT">ON_SALE_FULFILLMENT</option>
                </select>
              </>
            ) : null}
            <ActionButton type="submit" disabled={addModMut.isPending || (groupsQuery.data?.data.length ?? 0) === 0}>
              Simpan Modifier
            </ActionButton>
          </form>
        </SurfaceCard>
      </div>
      {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}

      {modsQuery.isLoading ? <SkeletonBlock className="h-28 w-full" /> : null}
      {modsQuery.isError ? <ErrorState message={modsQuery.error.message} onRetry={() => void modsQuery.refetch()} /> : null}
      {!modsQuery.isLoading && !modsQuery.isError && (modsQuery.data?.data.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada modifier" description="Buat grup modifier lalu tambahkan opsi tambahan/topping." />
      ) : null}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {(modsQuery.data?.data ?? []).map((m) => (
          <SurfaceCard key={m.id}>
            <div className="flex items-start justify-between">
              <p className="font-semibold">{m.name}</p>
              <MoneyText value={m.price_delta} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusBadge label={m.deduction_trigger ?? "TANPA POTONG STOK"} tone={m.deduction_trigger ? "success" : "neutral"} />
              {m.linked_qty_base ? (
                <span className="text-xs text-[var(--text-muted)]">Qty: {m.linked_qty_base}</span>
              ) : null}
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
