"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ConfirmDialog,
  ContextualGuideBanner,
  EmptyState,
  ErrorState,
  Plus,
  RowActions,
  ShieldAlert,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { tenantRequest } from "@/lib/api-client";
import { listOutlets } from "@/lib/outlets-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { MemberItem } from "./StaffFormPage";
import {
  canEditTargetMember,
  canManageMembers,
  formatShortId,
  formatStaffDate,
  getRoleMeta,
  isLastActiveOwner,
} from "./staff-config";

type MemberRow = MemberItem & Record<string, unknown>;
type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function StaffManager() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const { activeOutletId } = useActiveOutlet();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const canManage = canManageMembers(activeRole);
  const [confirmDelete, setConfirmDelete] = useState<MemberItem | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const listQuery = useQuery({
    queryKey: ["tenant", "members", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => {
      const qs = new URLSearchParams({ page: "1", per_page: "100" });
      if (activeOutletId) qs.set("outlet_id", activeOutletId);
      return tenantRequest<MemberItem[]>(`/tenant/members?${qs.toString()}`, { method: "GET" }, auth);
    },
    enabled: Boolean(accessToken && activeTenantId && canManage),
  });

  const outletsQuery = useQuery({
    queryKey: ["tenant", "outlets-ref", activeTenantId],
    queryFn: () => listOutlets(auth, { per_page: 100 }),
    enabled: Boolean(accessToken && activeTenantId && canManage),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      tenantRequest<null>(`/tenant/members/${id}`, { method: "DELETE" }, auth),
    onSuccess: () => {
      setConfirmDelete(null);
      setFeedback({ kind: "success", text: "Akses staf berhasil dinonaktifkan dan dihapus dari tim." });
      void qc.invalidateQueries({ queryKey: ["tenant", "members"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "billing"] });
    },
    onError: (err) => {
      setConfirmDelete(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus staf.",
      });
    },
  });

  const members = listQuery.data?.data ?? [];
  const outletMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of outletsQuery.data?.data ?? []) {
      map.set(o.id, o.code);
    }
    return map;
  }, [outletsQuery.data]);

  const activeCount = members.filter((m) => m.is_active).length;
  const activeOwnerCount = members.filter((m) => m.role === "OWNER" && m.is_active).length;
  const ownerAdminCount = members.filter(
    (m) => m.role === "OWNER" || m.role === "ADMIN_OUTLET",
  ).length;

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk mengelola staf & hak akses."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  if (!canManage) {
    return (
      <section className="space-y-4">
        <header>
          <h1 className="text-2xl font-bold">Manajemen Staf &amp; RBAC</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Akses pengelolaan tim dibatasi untuk Pemilik Usaha dan Admin Outlet.
          </p>
        </header>
        <SurfaceCard className="space-y-2 p-6">
          <div className="flex items-center gap-2 text-[var(--warning-fg)]">
            <ShieldAlert className="h-5 w-5" />
            <h2 className="text-base font-bold">Akses Hanya untuk Manajerial</h2>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Peran Anda saat ini ({getRoleMeta(activeRole).label}) tidak dapat melihat daftar akun staf atau mengubah hak akses tim.
          </p>
        </SurfaceCard>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Manajemen Staf &amp; RBAC</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola peran staf, penugasan outlet, serta proteksi satu-satunya Pemilik Usaha aktif.
          </p>
        </div>
        <Link
          href="/settings/staff/create"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-95"
        >
          <Plus className="h-4 w-4" /> Tambah Staf
        </Link>
      </header>

      <SplitSidebarLayout
        sidebar={
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              <StatCard label="Total Anggota Tim" value={members.length} tone="neutral" loading={listQuery.isLoading} />
              <StatCard
                label="Anggota Aktif"
                value={activeCount}
                tone="success"
                loading={listQuery.isLoading}
                progress={members.length ? (activeCount / members.length) * 100 : 0}
              />
              <StatCard label="Pemilik & Admin" value={ownerAdminCount} tone="info" loading={listQuery.isLoading} />
            </div>

            <ContextualGuideBanner
              storageKey="tenant-staff-rbac"
              compact
              defaultOpen
              title="Panduan Hak Akses (RBAC)"
              summary="Hanya Pemilik Usaha yang dapat mengelola akun Pemilik Usaha, kas pribadi, Laba Rugi, serta kredensial payment gateway."
              items={[
                { term: "Pemilik Aktif Terakhir", description: "Sistem menolak penonaktifan atau penurunan peran satu-satunya Pemilik Usaha aktif (HTTP 409)." },
                { term: "Penugasan Outlet", description: "Staf tanpa outlet spesifik dapat mengakses sesuai peran di seluruh cabang milik usaha Anda." },
              ]}
            />
          </>
        }
      >

      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)]/40 text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {listQuery.isError ? (
        <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} />
      ) : null}
      {outletsQuery.isError ? (
        <ErrorState
          message={`Gagal memuat referensi outlet: ${outletsQuery.error.message}`}
          onRetry={() => void outletsQuery.refetch()}
        />
      ) : null}

      <CraftTable<MemberRow>
        tableId="tenant-staff-table"
        tier="enterprise"
        language="id"
        data={members as MemberRow[]}
        isLoading={listQuery.isLoading}
        searchPlaceholder="Cari nama, email, atau peran staf..."
        emptyMessage="Belum ada staf terdaftar."
        enableColumnToggle
        onRefresh={() => {
          void listQuery.refetch();
          void outletsQuery.refetch();
        }}
        columns={[
          {
            key: "full_name",
            label_id: "Staf & Email",
            label_en: "Staff & Email",
            sortable: true,
            render: (_, row) => (
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[var(--text)]">{row.full_name}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {row.email ?? formatShortId(row.user_id)}
                </p>
              </div>
            ),
          },
          {
            key: "role",
            label_id: "Peran",
            label_en: "Role",
            sortable: true,
            filterType: "select",
            render: (v) => {
              const meta = getRoleMeta(String(v));
              return <StatusBadge label={meta.label} tone={meta.tone} dot />;
            },
          },
          {
            key: "outlet_ids",
            label_id: "Outlet Tugas",
            label_en: "Assigned Outlets",
            render: (_, row) => {
              const ids = row.outlet_ids ?? [];
              if (ids.length === 0) {
                return <span className="text-xs text-[var(--text-muted)]">Semua outlet</span>;
              }
              return (
                <div className="flex flex-wrap gap-1">
                  {ids.map((id) => (
                    <span
                      key={id}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--text)]"
                    >
                      {outletMap.get(id) ?? formatShortId(id)}
                    </span>
                  ))}
                </div>
              );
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
          {
            key: "created_at",
            label_id: "Terdaftar",
            label_en: "Joined",
            sortable: true,
            render: (v) => (
              <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                {formatStaffDate(String(v))}
              </span>
            ),
          },
        ]}
        actions={(row) => {
          const allowed = canEditTargetMember(activeRole, row.role);
          const lastOwner = isLastActiveOwner(row, activeOwnerCount);
          return (
            <RowActions
              onEdit={allowed ? () => router.push(`/settings/staff/${row.id}/edit`) : undefined}
              editLabel={`Ubah ${row.full_name}`}
              onDelete={allowed && !lastOwner ? () => setConfirmDelete(row) : undefined}
              deleteLabel={lastOwner ? "Pemilik aktif terakhir tidak dapat dihapus" : `Hapus ${row.full_name}`}
              deleteDisabled={deleteMutation.isPending || lastOwner}
            />
          );
        }}
      />
      </SplitSidebarLayout>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Hapus Akses Staf?"
        description={
          confirmDelete
            ? `${confirmDelete.full_name} (${confirmDelete.email ?? formatShortId(confirmDelete.user_id)}) akan langsung dinonaktifkan dan tidak dapat mengakses data usaha ini.`
            : ""
        }
        confirmLabel={deleteMutation.isPending ? "Menghapus..." : "Hapus Staf"}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteMutation.mutate(confirmDelete.id);
        }}
      />
    </section>
  );
}
