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

interface MemberItem {
  id: string;
  user_id: string;
  role: string;
  is_active: boolean;
}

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
    queryFn: () => tenantRequest<MemberItem[]>("/tenant/members?page=1&per_page=50", { method: "GET" }, auth),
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

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola staf & RBAC." />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold underline">Buka Halaman Login</Link>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-4">
      {msg ? <p className="text-xs text-[var(--text-muted)]">{msg}</p> : null}
      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          addMutation.mutate();
        }}
        className="grid gap-2 md:grid-cols-3"
      >
        <input required placeholder="User ID (UUID)" value={userId} onChange={(e) => setUserId(e.target.value)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 font-mono text-xs" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm">
          <option value="OWNER">OWNER</option>
          <option value="ADMIN_OUTLET">ADMIN_OUTLET</option>
          <option value="CASHIER">CASHIER</option>
          <option value="KITCHEN_WAREHOUSE">KITCHEN_WAREHOUSE</option>
        </select>
        <ActionButton type="submit" disabled={addMutation.isPending}>
          {addMutation.isPending ? "Menambahkan..." : "Tambah Staf"}
        </ActionButton>
      </form>

      {listQuery.isLoading ? (
        <SkeletonBlock className="h-24 w-full" />
      ) : listQuery.isError ? (
        <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} />
      ) : !listQuery.data?.data.length ? (
        <EmptyState title="Belum ada staf" description="Tambahkan anggota tim melalui formulir di atas." />
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {listQuery.data.data.map((m) => (
            <SurfaceCard key={m.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-mono text-xs">{m.user_id}</p>
                <StatusBadge label={m.role} tone={m.role === "OWNER" ? "success" : "info"} />
              </div>
              <ActionButton onClick={() => deleteMutation.mutate(m.id)}>Hapus</ActionButton>
            </SurfaceCard>
          ))}
        </div>
      )}
    </div>
  );
}
