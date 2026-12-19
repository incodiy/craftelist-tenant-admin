"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";

const MASTER_TABS = [
  { slug: "warehouses", label: "Gudang" },
  { slug: "storage-locations", label: "Lokasi Rak" },
  { slug: "categories", label: "Kategori" },
  { slug: "units", label: "Satuan" },
  { slug: "unit-conversions", label: "Konversi" },
  { slug: "suppliers", label: "Pemasok" },
  { slug: "waste-reasons", label: "Alasan Waste" },
  { slug: "payment-methods", label: "Metode Bayar" },
  { slug: "expense-categories", label: "Kategori Biaya" },
  { slug: "delivery-zones", label: "Zona Kirim" },
] as const;

type MasterSlug = (typeof MASTER_TABS)[number]["slug"];
type MasterRow = { id: string; code?: string; name?: string; [k: string]: unknown };

export function MastersHub() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [tab, setTab] = useState<MasterSlug>("warehouses");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [extra, setExtra] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["tenant", "masters", activeTenantId, tab],
    queryFn: () =>
      tenantRequest<MasterRow[]>(`/masters/${tab}?page=1&per_page=50`, { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> =
        tab === "categories"
          ? { name: name.trim(), category_scope: extra.trim() || "PRODUCT" }
          : tab === "units"
            ? { code: code.trim(), name: name.trim(), dimension: extra.trim() || "MASS" }
            : tab === "payment-methods"
              ? { code: code.trim(), name: name.trim(), channel_type: extra.trim() || "CASH" }
              : tab === "expense-categories"
                ? { code: code.trim(), name: name.trim(), default_allocation: extra.trim() || "BISNIS" }
                : tab === "storage-locations"
                  ? { warehouse_id: extra.trim(), code: code.trim(), name: name.trim() }
                  : tab === "delivery-zones"
                    ? { outlet_id: extra.trim(), name: name.trim(), flat_fee: code.trim() || "0" }
                    : tab === "unit-conversions"
                      ? { from_unit_id: code.trim(), to_unit_id: name.trim(), factor: extra.trim() || "1" }
                      : { code: code.trim(), name: name.trim() };
      return tenantRequest<MasterRow>(
        `/masters/${tab}`,
        { method: "POST", body: JSON.stringify(payload) },
        auth,
      );
    },
    onSuccess: () => {
      setCode("");
      setName("");
      setExtra("");
      setMsg("Master data berhasil ditambahkan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "masters", activeTenantId, tab] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menambah master data."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      tenantRequest<null>(`/masters/${tab}/${id}`, { method: "DELETE" }, auth),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["tenant", "masters", activeTenantId, tab] }),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola 10 Master Data dinamis." />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold underline">Buka Halaman Login</Link>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {MASTER_TABS.map((t) => (
          <button
            key={t.slug}
            type="button"
            onClick={() => {
              setTab(t.slug);
              setMsg(null);
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
              tab === t.slug
                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                : "border-[var(--border-subtle)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <SurfaceCard className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Tambah {MASTER_TABS.find((t) => t.slug === tab)?.label}</h2>
          <StatusBadge label={tab} tone="info" />
        </div>
        {msg ? <p className="text-xs text-[var(--text-muted)]">{msg}</p> : null}
        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="grid gap-2 md:grid-cols-4"
        >
          {tab !== "categories" ? (
            <input
              required
              placeholder={tab === "unit-conversions" ? "from_unit_id (UUID)" : tab === "delivery-zones" ? "flat_fee (Rp)" : "Kode"}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
            />
          ) : null}
          <input
            required
            placeholder={tab === "unit-conversions" ? "to_unit_id (UUID)" : "Nama"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          {["categories", "units", "payment-methods", "expense-categories", "storage-locations", "delivery-zones", "unit-conversions"].includes(tab) ? (
            <input
              placeholder={
                tab === "storage-locations"
                  ? "warehouse_id (UUID)"
                  : tab === "delivery-zones"
                    ? "outlet_id (UUID)"
                    : tab === "unit-conversions"
                      ? "factor (1000)"
                      : tab === "categories"
                        ? "PRODUCT / INVENTORY / BOTH"
                        : tab === "units"
                          ? "MASS / VOLUME / COUNT"
                          : tab === "payment-methods"
                            ? "CASH / STATIC_QRIS / ..."
                            : "BISNIS / PRIBADI"
              }
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
            />
          ) : null}
          <ActionButton type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Menyimpan..." : "Simpan"}
          </ActionButton>
        </form>
      </SurfaceCard>

      {listQuery.isLoading ? (
        <SkeletonBlock className="h-24 w-full" />
      ) : listQuery.isError ? (
        <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} />
      ) : !listQuery.data?.data.length ? (
        <EmptyState title="Data master masih kosong" description={`Belum ada entri untuk ${tab}.`} />
      ) : (
        <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
          {listQuery.data.data.map((row) => (
            <SurfaceCard key={row.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium">{row.name ?? row.id.slice(0, 8)}</p>
                {row.code ? <p className="font-mono text-xs text-[var(--text-muted)]">{row.code}</p> : null}
              </div>
              <ActionButton onClick={() => deleteMutation.mutate(row.id)}>Hapus</ActionButton>
            </SurfaceCard>
          ))}
        </div>
      )}
    </div>
  );
}
