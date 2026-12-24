"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  EmptyState,
  ErrorState,
  StatCard,
  StatusBadge,
  SurfaceCard,
  type StatusTone,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";

interface MemberItem {
  id: string;
  user_id: string;
  role: string;
  is_active: boolean;
}

type MemberRow = MemberItem & Record<string, unknown>;

const ROLE_OPTIONS = [
  { value: "OWNER", label: "Pemilik Usaha", description: "Akses penuh pengaturan, keuangan, dan seluruh cabang" },
  { value: "ADMIN_OUTLET", label: "Admin Outlet", description: "Kelola operasional, stok, dan laporan outlet" },
  { value: "CASHIER", label: "Kasir", description: "Transaksi POS, shift kasir, dan verifikasi pembayaran" },
  { value: "KITCHEN_WAREHOUSE", label: "Dapur & Gudang", description: "Batch produksi, stok FEFO, dan pemenuhan pesanan" },
];

const ROLE_META: Record<string, { label: string; tone: StatusTone }> = {
  OWNER: { label: "Pemilik Usaha", tone: "success" },
  ADMIN_OUTLET: { label: "Admin Outlet", tone: "info" },
  CASHIER: { label: "Kasir", tone: "primary" as StatusTone },
  KITCHEN_WAREHOUSE: { label: "Dapur & Gudang", tone: "warning" },
};

export function StaffManager() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("CASHIER");
  const [msg, setMsg] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["tenant", "members", activeTenantId],
    queryFn: () => tenantRequest<MemberItem[]>("/tenant/members?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      tenantRequest<MemberItem>(
        "/tenant/members",
        { method: "POST", body: JSON.stringify({ user_id: userId.trim(), role }) },
        auth,
      ),
    onSuccess: () => {
      setUserId("");
      setMsg("Staf berhasil ditambahkan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "members"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menambah staf."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      tenantRequest<null>(`/tenant/members/${id}`, { method: "DELETE" }, auth),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["tenant", "members"] }),
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menghapus staf."),
  });

  const members = listQuery.data?.data ?? [];
  const activeCount = members.filter((m) => m.is_active).length;

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola staf & hak akses." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total Anggota Tim" value={members.length} tone="neutral" loading={listQuery.isLoading} />
        <StatCard
          label="Anggota Aktif"
          value={activeCount}
          tone="success"
          loading={listQuery.isLoading}
          progress={members.length ? (activeCount / members.length) * 100 : 0}
        />
        <StatCard
          label="Pemilik & Admin"
          value={members.filter((m) => m.role === "OWNER" || m.role === "ADMIN_OUTLET").length}
          tone="info"
          loading={listQuery.isLoading}
        />
      </div>

      <SurfaceCard className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Tambah Anggota Staf</h2>
          <p className="text-xs text-[var(--text-muted)]">Berikan akses sesuai peran operasional staf di usaha Anda.</p>
        </div>
        {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}
        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            addMutation.mutate();
          }}
          className="grid gap-3 md:grid-cols-3 md:items-end"
        >
          <div className="space-y-1.5">
            <label htmlFor="staff-user-id" className="block text-xs font-semibold text-[var(--text)]">ID Pengguna</label>
            <input
              id="staff-user-id"
              required
              placeholder="Masukkan UUID pengguna"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs"
            />
          </div>
          <CraftSelect
            id="staff-role"
            label="Peran Akses"
            value={role}
            onChange={setRole}
            options={ROLE_OPTIONS}
          />
          <ActionButton type="submit" disabled={addMutation.isPending} className="min-h-10">
            {addMutation.isPending ? "Menambahkan..." : "+ Tambah Staf"}
          </ActionButton>
        </form>
      </SurfaceCard>

      {listQuery.isError ? (
        <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} />
      ) : null}

      <CraftTable<MemberRow>
        tableId="tenant-staff-table"
        tier="enterprise"
        language="id"
        data={members as MemberRow[]}
        isLoading={listQuery.isLoading}
        searchPlaceholder="Cari ID pengguna atau peran..."
        emptyMessage="Belum ada staf terdaftar."
        enableColumnToggle
        onRefresh={() => void listQuery.refetch()}
        columns={[
          {
            key: "user_id",
            label_id: "ID Pengguna",
            label_en: "User ID",
            sortable: true,
            render: (v) => <span className="font-mono text-xs text-[var(--text)]">{String(v)}</span>,
          },
          {
            key: "role",
            label_id: "Peran",
            label_en: "Role",
            sortable: true,
            filterType: "select",
            render: (v) => {
              const key = String(v);
              const meta = ROLE_META[key] ?? { label: key, tone: "neutral" as StatusTone };
              const safeTone: StatusTone =
                meta.tone === ("primary" as StatusTone) ? "info" : meta.tone;
              return <StatusBadge label={meta.label} tone={safeTone} dot />;
            },
          },
          {
            key: "is_active",
            label_id: "Status",
            label_en: "Status",
            sortable: true,
            render: (v) => (
              <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot />
            ),
          },
        ]}
        actions={(row) => (
          <button
            type="button"
            disabled={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate(row.id)}
            className="inline-flex h-8 items-center rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-bg)]/50 px-2.5 text-[11px] font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)] disabled:opacity-50"
          >
            Hapus
          </button>
        )}
      />
    </div>
  );
}
