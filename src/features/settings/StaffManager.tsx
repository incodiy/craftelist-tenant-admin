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
  StatusBadge,
  SurfaceCard,
  Users,
} from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { tenantRequest } from "@/lib/api-client";
import { listOutlets } from "@/lib/outlets-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  SettingsFeedbackBanner,
  SettingsSubNav,
  type SettingsFeedbackState,
} from "./SettingsSubNav";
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

export function StaffManager() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const { activeOutletId, activeOutlet } = useActiveOutlet();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const canManage = canManageMembers(activeRole);
  const [confirmDelete, setConfirmDelete] = useState<MemberItem | null>(null);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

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
  const activePct = members.length ? Math.round((activeCount / members.length) * 100) : 0;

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
      <section className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text)]">Manajemen Staf &amp; RBAC</h1>
            <p className="text-sm text-[var(--text-muted)]">
              Akses pengelolaan tim dibatasi untuk Pemilik Usaha dan Admin Outlet.
            </p>
          </div>
          <StatusBadge label="Manajerial" tone="warning" dot />
        </header>
        <SettingsSubNav />
        <SurfaceCard className="space-y-2 p-6">
          <div className="flex items-center gap-2 text-[var(--warning-fg)]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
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
          <h1 className="text-2xl font-bold text-[var(--text)]">Manajemen Staf &amp; RBAC</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola peran staf, penugasan outlet, serta proteksi satu-satunya Pemilik Usaha aktif.
          </p>
        </div>
        <StatusBadge label={activeOutlet ? `Filter: ${activeOutlet.code}` : "Semua Outlet"} tone="info" dot />
      </header>

      <SettingsSubNav />

      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          {listQuery.isError ? (
            <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} />
          ) : null}
          {outletsQuery.isError ? (
            <ErrorState
              message={`Gagal memuat referensi outlet: ${outletsQuery.error.message}`}
              onRetry={() => void outletsQuery.refetch()}
            />
          ) : null}

          <SurfaceCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
                  Daftar Anggota Tim &amp; Peran
                </h2>
              </div>
              <StatusBadge label={`${members.length} Anggota`} tone="neutral" />
            </div>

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
          </SurfaceCard>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <SurfaceCard className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                Ringkasan Tim &amp; RBAC
              </h2>
              <StatusBadge label={`${activePct}% Aktif`} tone="success" />
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Total Anggota Tim</dt>
                <dd className="font-mono font-bold tabular-nums text-[var(--text)]">{members.length}</dd>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Anggota Aktif</dt>
                  <dd className="font-mono font-bold tabular-nums text-[var(--success-fg)]">{activeCount}</dd>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${activePct}%` }} />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Pemilik &amp; Admin</dt>
                <dd className="font-mono font-bold tabular-nums text-[var(--text)]">{ownerAdminCount}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--border)]/70 pt-2">
                <dt className="text-[var(--text-muted)]">Kuota Staf Paket</dt>
                <dd>
                  <Link href="/settings/billing" className="font-semibold text-[var(--primary)] hover:underline">
                    Cek Kuota →
                  </Link>
                </dd>
              </div>
            </dl>

            <Link
              href="/settings/staff/create"
              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-95"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Staf Baru
            </Link>
          </SurfaceCard>

          <ContextualGuideBanner
            storageKey="tenant-staff-rbac"
            compact
            title="Panduan Hak Akses (RBAC)"
            summary="Hanya Pemilik Usaha yang dapat mengelola akun Pemilik Usaha, kas pribadi, Laba Rugi, serta kredensial payment gateway."
            items={[
              {
                term: "Pemilik Aktif Terakhir",
                description: "Sistem menolak penonaktifan atau penurunan peran satu-satunya Pemilik Usaha aktif (HTTP 409).",
              },
              {
                term: "Penugasan Outlet",
                description: "Staf tanpa outlet spesifik dapat mengakses sesuai peran di seluruh cabang milik usaha Anda.",
              },
            ]}
          />
        </aside>
      </div>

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
