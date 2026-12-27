"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActionButton,
  ArrowLeft,
  CraftSelect,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  createModifier,
  listInventoryItems,
  listModifierGroups,
  listModifiers,
  updateModifier,
  type DeductionTrigger,
} from "@/lib/f3-api";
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
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [mGroup, setMGroup] = useState("");
  const [mName, setMName] = useState("");
  const [priceDelta, setPriceDelta] = useState("0");
  const [linkItem, setLinkItem] = useState("");
  const [linkQty, setLinkQty] = useState("");
  const [trigger, setTrigger] = useState<DeductionTrigger | "">("");
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const groupsQuery = useQuery({
    queryKey: ["tenant", "modifier-groups", activeTenantId],
    queryFn: () => listModifierGroups(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const modsQuery = useQuery({
    queryKey: ["tenant", "modifiers", activeTenantId],
    queryFn: () => listModifiers(auth),
    enabled: mode === "edit" && Boolean(accessToken && activeTenantId),
  });
  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", activeTenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const existing = useMemo(() => {
    if (mode !== "edit" || !modifierId) return undefined;
    return (modsQuery.data?.data ?? []).find((m) => m.id === modifierId);
  }, [mode, modifierId, modsQuery.data]);

  useEffect(() => {
    if (!existing || hydratedId === existing.id) return;
    setMGroup(existing.modifier_group_id);
    setMName(existing.name);
    setPriceDelta(String(existing.price_delta ?? "0"));
    setLinkItem(existing.linked_inventory_item_id ?? "");
    setLinkQty(existing.linked_qty_base ? String(existing.linked_qty_base) : "");
    setTrigger(existing.deduction_trigger ?? "");
    setHydratedId(existing.id);
  }, [existing, hydratedId]);

  const effectiveGroupId = mGroup;

  const saveMut = useMutation({
    mutationFn: () => {
      if (!effectiveGroupId) throw new Error("Grup modifier wajib dipilih.");
      if (linkItem && (!linkQty.trim() || Number(linkQty) <= 0 || !trigger)) {
        throw new Error("Isi Qty potong (>0) dan Waktu Potong Stok saat menautkan bahan.");
      }
      const payload = {
        modifier_group_id: effectiveGroupId,
        name: mName.trim(),
        price_delta: priceDelta.trim() || "0",
        linked_inventory_item_id: linkItem || null,
        linked_qty_base: linkItem ? linkQty.trim() : null,
        deduction_trigger: linkItem ? trigger || null : null,
      };
      return mode === "edit" && modifierId
        ? updateModifier(auth, modifierId, payload)
        : createModifier(auth, payload);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers"] });
      setFeedback({
        kind: "success",
        text: mode === "edit" ? "Modifier berhasil diperbarui." : "Modifier berhasil ditambahkan.",
      });
      if (mode === "create") router.push("/catalog?tab=modifiers");
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan modifier.",
      }),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola modifier." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }
  if (mode === "edit" && modsQuery.isLoading) return <SkeletonBlock className="h-72 w-full" />;
  if (mode === "edit" && modsQuery.isError) return <ErrorState message={modsQuery.error.message} onRetry={() => void modsQuery.refetch()} />;
  if (mode === "edit" && !modsQuery.isLoading && !existing) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Modifier tidak ditemukan" description="Opsi modifier mungkin telah dihapus." />
        <Link href="/catalog?tab=modifiers" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold">
          ← Kembali ke Modifier
        </Link>
      </SurfaceCard>
    );
  }

  const groupName = (groupsQuery.data?.data ?? []).find((g) => g.id === effectiveGroupId)?.name ?? "-";

  return (
    <div className="space-y-4">
      <div>
        <Link href="/catalog?tab=modifiers" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Modifier
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text)]">
          {mode === "edit" ? `Edit Modifier: ${existing?.name ?? ""}` : "Tambah Opsi Modifier"}
        </h1>
      </div>

      {groupsQuery.isError ? <ErrorState message={groupsQuery.error.message} onRetry={() => void groupsQuery.refetch()} /> : null}
      {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setFeedback(null);
          saveMut.mutate();
        }}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
      >
        <SurfaceCard className="space-y-4">
          <h2 className="text-sm font-bold text-[var(--text)]">Detail Opsi Modifier</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <CraftSelect label="Grup Modifier" value={effectiveGroupId} onChange={setMGroup} placeholder="Pilih grup" options={(groupsQuery.data?.data ?? []).map((g) => ({ value: g.id, label: g.name }))} />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text)]">Nama Opsi</label>
              <input value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Contoh: Ekstra Keju" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text)]">Tambahan Harga (Rp)</label>
              <input value={priceDelta} onChange={(e) => setPriceDelta(e.target.value)} required className={NUM_INPUT} />
            </div>
            <CraftSelect label="Tautan Bahan Stok (opsional)" value={linkItem} onChange={setLinkItem} placeholder="Tanpa tautan stok" options={[{ value: "", label: "Tanpa tautan stok" }, ...(itemsQuery.data?.data ?? []).map((i) => ({ value: i.id, label: `${i.sku_code} — ${i.name}` }))]} />
            {linkItem ? (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--text)]">Qty Potong Stok (&gt;0)</label>
                  <input value={linkQty} onChange={(e) => setLinkQty(e.target.value)} required className={NUM_INPUT} />
                </div>
                <CraftSelect label="Waktu Potong Stok" value={trigger} onChange={(v) => setTrigger(v as DeductionTrigger)} placeholder="Pilih waktu" options={TRIGGER_OPTIONS} />
              </>
            ) : null}
          </div>
        </SurfaceCard>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <SurfaceCard className="space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Modifier</h2>
            <StatusBadge label={linkItem ? "Potong Stok Aktif" : "Tanpa Potong Stok"} tone={linkItem ? "success" : "neutral"} dot />
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Grup</dt><dd className="font-semibold">{groupName}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--text-muted)]">Nama</dt><dd className="font-semibold">{mName || "-"}</dd></div>
              <div className="flex justify-between gap-2 border-t border-[var(--border)] pt-2">
                <dt className="text-[var(--text-muted)]">Tambahan Harga</dt>
                <dd className="font-bold"><MoneyText value={priceDelta.trim() || "0"} /></dd>
              </div>
            </dl>
            {feedback ? (
              <div className={`rounded-xl border px-3 py-2 text-xs font-medium ${feedback.kind === "error" ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]" : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"}`}>
                {feedback.text}
              </div>
            ) : null}
            <div className="flex flex-col gap-2 pt-1">
              <ActionButton type="submit" disabled={saveMut.isPending || !effectiveGroupId} className="w-full justify-center">
                {saveMut.isPending ? "Menyimpan..." : mode === "edit" ? "Simpan Perubahan" : "Simpan Modifier"}
              </ActionButton>
              <Link href="/catalog?tab=modifiers" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                Batal
              </Link>
            </div>
          </SurfaceCard>
        </aside>
      </form>
    </div>
  );
}
