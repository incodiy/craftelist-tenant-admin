"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";

interface OutletItem {
  id: string;
  code: string;
  name: string;
  address: string;
  city: string;
  is_open: boolean;
  qr_token: string;
}

export function OutletsManager() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<OutletItem | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["tenant", "outlets", activeTenantId],
    queryFn: () => tenantRequest<OutletItem[]>("/outlets?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      tenantRequest<OutletItem>(
        "/outlets",
        {
          method: "POST",
          body: JSON.stringify({ code: code.trim(), name: name.trim(), address: address.trim(), city: city.trim() }),
        },
        auth,
      ),
    onSuccess: () => {
      setCode("");
      setName("");
      setAddress("");
      setCity("");
      setMsg("Outlet berhasil ditambahkan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "outlets"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menambah outlet."),
  });

  const toggleMutation = useMutation({
    mutationFn: (o: OutletItem) =>
      tenantRequest<OutletItem>(
        `/outlets/${o.id}/status`,
        { method: "PATCH", body: JSON.stringify({ is_open: !o.is_open }) },
        auth,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["tenant", "outlets"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tenantRequest<null>(`/outlets/${id}`, { method: "DELETE" }, auth),
    onSuccess: () => {
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ["tenant", "outlets"] });
    },
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <EmptyState title="Sesi tenant belum aktif" description="Masuk atau daftarkan bakery Anda untuk mengelola outlet." />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold underline">Buka Halaman Login</Link>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-3">
        <h2 className="text-lg font-semibold">Tambah Outlet Baru</h2>
        {msg ? <p className="text-xs text-[var(--text-muted)]">{msg}</p> : null}
        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="grid gap-3 md:grid-cols-5"
        >
          <input required placeholder="Kode" value={code} onChange={(e) => setCode(e.target.value)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm" />
          <input required placeholder="Nama Outlet" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm" />
          <input required placeholder="Alamat" value={address} onChange={(e) => setAddress(e.target.value)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm" />
          <input required placeholder="Kota" value={city} onChange={(e) => setCity(e.target.value)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm" />
          <ActionButton type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Menyimpan..." : "Tambah"}
          </ActionButton>
        </form>
      </SurfaceCard>

      {listQuery.isLoading ? (
        <SkeletonBlock className="h-28 w-full" />
      ) : listQuery.isError ? (
        <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} />
      ) : !listQuery.data?.data.length ? (
        <EmptyState title="Belum ada outlet" description="Tambahkan cabang bakery pertama Anda." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {listQuery.data.data.map((outlet) => (
            <SurfaceCard key={outlet.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{outlet.name}</h3>
                  <p className="text-xs text-[var(--text-muted)]">{outlet.code} · {outlet.city}</p>
                </div>
                <StatusBadge label={outlet.is_open ? "BUKA" : "TUTUP"} tone={outlet.is_open ? "success" : "warning"} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">{outlet.address}</p>
              <div className="flex gap-2">
                <ActionButton onClick={() => toggleMutation.mutate(outlet)}>
                  {outlet.is_open ? "Tutup" : "Buka"}
                </ActionButton>
                <ActionButton onClick={() => setDeleteTarget(outlet)}>Hapus</ActionButton>
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Outlet ${deleteTarget?.name ?? ""}?`}
        description="Outlet akan dinonaktifkan secara soft-delete."
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
