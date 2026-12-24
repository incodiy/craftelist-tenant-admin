"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  StatCard,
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

type OutletRow = OutletItem & Record<string, unknown>;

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
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">("all");
  const [deleteTarget, setDeleteTarget] = useState<OutletItem | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["tenant", "outlets", activeTenantId],
    queryFn: () => tenantRequest<OutletItem[]>("/outlets?page=1&per_page=100", { method: "GET" }, auth),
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

  const outlets = listQuery.data?.data ?? [];
  const openCount = outlets.filter((o) => o.is_open).length;
  const closedCount = outlets.length - openCount;
  const filteredRows = useMemo(() => {
    const list =
      statusFilter === "open"
        ? outlets.filter((o) => o.is_open)
        : statusFilter === "closed"
          ? outlets.filter((o) => !o.is_open)
          : outlets;
    return list as OutletRow[];
  }, [outlets, statusFilter]);

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk atau daftarkan bakery Anda untuk mengelola outlet." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Total Outlet"
          value={outlets.length}
          subtitle="Seluruh cabang terdaftar"
          tone="neutral"
          loading={listQuery.isLoading}
          active={statusFilter === "all"}
          onClick={() => setStatusFilter("all")}
        />
        <StatCard
          label="Sedang Buka"
          value={openCount}
          subtitle="Menerima transaksi POS & online"
          tone="success"
          loading={listQuery.isLoading}
          progress={outlets.length ? (openCount / outlets.length) * 100 : 0}
          active={statusFilter === "open"}
          onClick={() => setStatusFilter((p) => (p === "open" ? "all" : "open"))}
        />
        <StatCard
          label="Sedang Tutup"
          value={closedCount}
          subtitle="Sementara tidak menerima pesanan"
          tone="warning"
          loading={listQuery.isLoading}
          progress={outlets.length ? (closedCount / outlets.length) * 100 : 0}
          active={statusFilter === "closed"}
          onClick={() => setStatusFilter((p) => (p === "closed" ? "all" : "closed"))}
        />
      </div>

      <SurfaceCard className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Tambah Outlet Baru</h2>
          <p className="text-xs text-[var(--text-muted)]">Daftarkan cabang bakery untuk pengelolaan stok, kasir, dan kuota PO terpisah.</p>
        </div>
        {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}
        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="grid gap-3 md:grid-cols-5"
        >
          <input required placeholder="Kode (mis. BDG-01)" value={code} onChange={(e) => setCode(e.target.value)} className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          <input required placeholder="Nama Outlet" value={name} onChange={(e) => setName(e.target.value)} className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          <input required placeholder="Alamat lengkap" value={address} onChange={(e) => setAddress(e.target.value)} className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          <input required placeholder="Kota" value={city} onChange={(e) => setCity(e.target.value)} className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          <ActionButton type="submit" disabled={createMutation.isPending} className="min-h-10">
            {createMutation.isPending ? "Menyimpan..." : "+ Tambah Outlet"}
          </ActionButton>
        </form>
      </SurfaceCard>

      {listQuery.isError ? (
        <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} />
      ) : null}

      <CraftTable<OutletRow>
        tableId="tenant-outlets-table"
        tier="enterprise"
        language="id"
        data={filteredRows}
        isLoading={listQuery.isLoading}
        searchPlaceholder="Cari nama, kode, atau kota outlet..."
        emptyMessage="Belum ada outlet yang cocok dengan filter."
        enableExport
        exportFilename="craftelist-outlets"
        enableColumnToggle
        onRefresh={() => void listQuery.refetch()}
        columns={[
          {
            key: "code",
            label_id: "Kode",
            label_en: "Code",
            sortable: true,
            render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
          },
          {
            key: "name",
            label_id: "Nama Outlet",
            label_en: "Name",
            sortable: true,
            render: (_v, row) => (
              <div>
                <p className="text-xs font-semibold text-[var(--text)]">{row.name}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{row.address}</p>
              </div>
            ),
          },
          {
            key: "city",
            label_id: "Kota",
            label_en: "City",
            sortable: true,
            filterType: "select",
            render: (v) => <span className="text-xs text-[var(--text)]">{String(v)}</span>,
          },
          {
            key: "is_open",
            label_id: "Status",
            label_en: "Status",
            sortable: true,
            render: (v) => (
              <StatusBadge
                label={v ? "Buka" : "Tutup"}
                tone={v ? "success" : "warning"}
                dot
              />
            ),
          },
        ]}
        actions={(row) => (
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              disabled={toggleMutation.isPending}
              onClick={() => toggleMutation.mutate(row)}
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)] disabled:opacity-50"
            >
              {row.is_open ? "Tutup" : "Buka"}
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(row)}
              className="inline-flex h-8 items-center rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-bg)]/50 px-2.5 text-[11px] font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
            >
              Hapus
            </button>
          </div>
        )}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Outlet ${deleteTarget?.name ?? ""}?`}
        description="Outlet akan dinonaktifkan secara aman tanpa menghapus riwayat transaksi."
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
