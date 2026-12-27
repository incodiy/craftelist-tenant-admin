"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CraftSelect,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  SectionCard,
  ShieldAlert,
  SkeletonBlock,
  StatusBadge,
  Store,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { PageHeader } from "@/components/PageHeader";
import { StickyFormLayout, StickyFormSkeleton } from "@/components/StickyFormLayout";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { tenantRequest } from "@/lib/api-client";
import { listOutlets } from "@/lib/outlets-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { StaffFormSidebar, type StaffQuotaInfo } from "./StaffFormSidebar";
import {
  canEditTargetMember,
  canManageMembers,
  dedupIds,
  diffMemberPatch,
  formatShortId,
  getRoleMeta,
  isLastActiveOwner,
  roleOptionsForActor,
  sameIdSet,
  validateCreateStaffForm,
} from "./staff-config";

export interface MemberItem {
  id: string;
  tenant_id: string;
  user_id: string;
  full_name: string;
  email?: string | null;
  role: string;
  is_active: boolean;
  outlet_ids: string[];
  created_at: string;
}

type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function StaffFormPage({
  mode,
  membershipId,
}: {
  mode: "create" | "edit";
  membershipId?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const canManage = canManageMembers(activeRole);

  const [email, setEmail] = useState("");
  const [createNewAccount, setCreateNewAccount] = useState(false);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("CASHIER");
  const [isActive, setIsActive] = useState(true);
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [initialized, setInitialized] = useState(mode === "create");
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const memberQ = useQuery({
    queryKey: ["tenant", "member-detail", activeTenantId, membershipId],
    queryFn: () =>
      tenantRequest<MemberItem>(`/tenant/members/${membershipId}`, { method: "GET" }, auth),
    enabled: Boolean(mode === "edit" && membershipId && accessToken && activeTenantId && canManage),
  });
  const membersListQ = useQuery({
    queryKey: ["tenant", "members", activeTenantId],
    queryFn: () =>
      tenantRequest<MemberItem[]>("/tenant/members?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(mode === "edit" && accessToken && activeTenantId && canManage),
  });
  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets-ref", activeTenantId],
    queryFn: () => listOutlets(auth, { per_page: 100 }),
    enabled: Boolean(accessToken && activeTenantId && canManage),
  });
  const quotaQ = useQuery({
    queryKey: ["tenant", "billing", activeTenantId],
    queryFn: () =>
      tenantRequest<StaffQuotaInfo>("/billing/subscription", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId && canManage),
  });

  const memberData = memberQ.data?.data;

  useEffect(() => {
    if (mode === "edit" && memberData && !initialized) {
      setRole(memberData.role);
      setIsActive(memberData.is_active);
      setSelectedOutletIds(dedupIds(memberData.outlet_ids ?? []));
      setInitialized(true);
    }
  }, [mode, memberData, initialized]);

  const roleOptions = useMemo(() => roleOptionsForActor(activeRole), [activeRole]);
  const selectedRoleMeta = getRoleMeta(role);
  const outlets = outletsQ.data?.data ?? [];
  const activeOwnerCount = (membersListQ.data?.data ?? []).filter(
    (m) => m.role === "OWNER" && m.is_active,
  ).length;
  const targetLockedAsLastOwner =
    mode === "edit" && memberData ? isLastActiveOwner(memberData, activeOwnerCount) : false;
  const targetForbidden =
    mode === "edit" && memberData ? !canEditTargetMember(activeRole, memberData.role) : false;
  const isDirty =
    mode === "create"
      ? Boolean(email.trim() || fullName.trim() || password || selectedOutletIds.length > 0)
      : Boolean(
          memberData &&
            (role !== memberData.role ||
              isActive !== memberData.is_active ||
              !sameIdSet(memberData.outlet_ids ?? [], selectedOutletIds)),
        );
  useUnsavedChangesGuard(isDirty);

  const createMutation = useMutation({
    mutationFn: () =>
      tenantRequest<MemberItem>(
        "/tenant/members",
        {
          method: "POST",
          body: JSON.stringify({
            identifier: email.trim().toLowerCase(),
            ...(createNewAccount ? { full_name: fullName.trim(), password } : {}),
            role,
            outlet_ids: dedupIds(selectedOutletIds),
          }),
        },
        auth,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "members"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "billing"] });
      router.push("/settings/staff");
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menambahkan anggota staf.",
      }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!memberData) return;
      const patch = diffMemberPatch(
        { role: memberData.role, is_active: memberData.is_active },
        { role, is_active: isActive },
      );
      if (Object.keys(patch).length > 0) {
        await tenantRequest<MemberItem>(
          `/tenant/members/${memberData.id}`,
          { method: "PATCH", body: JSON.stringify(patch) },
          auth,
        );
      }
      if (!sameIdSet(memberData.outlet_ids ?? [], selectedOutletIds)) {
        await tenantRequest<MemberItem>(
          `/tenant/members/${memberData.id}/outlets`,
          { method: "PUT", body: JSON.stringify({ outlet_ids: dedupIds(selectedOutletIds) }) },
          auth,
        );
      }
    },
    onSuccess: () => {
      setFeedback({ kind: "success", text: "Perubahan staf & penugasan outlet berhasil disimpan." });
      void qc.invalidateQueries({ queryKey: ["tenant", "members"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "member-detail", activeTenantId, membershipId] });
      void qc.invalidateQueries({ queryKey: ["tenant", "billing"] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan perubahan staf.",
      }),
  });

  const toggleOutlet = (oid: string) =>
    setSelectedOutletIds((prev) =>
      prev.includes(oid) ? prev.filter((id) => id !== oid) : [...prev, oid],
    );

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    if (mode === "create") {
      const err = validateCreateStaffForm({ email, createNewAccount, fullName, password, role });
      if (err) {
        setFeedback({ kind: "error", text: err });
        return;
      }
      createMutation.mutate();
      return;
    }
    if (!memberData) return;
    const patch = diffMemberPatch(
      { role: memberData.role, is_active: memberData.is_active },
      { role, is_active: isActive },
    );
    if (Object.keys(patch).length === 0 && sameIdSet(memberData.outlet_ids ?? [], selectedOutletIds)) {
      setFeedback({ kind: "error", text: "Tidak ada perubahan untuk disimpan." });
      return;
    }
    saveMutation.mutate();
  };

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
  if (!canManage || targetForbidden) {
    return (
      <SurfaceCard className="mx-auto max-w-xl space-y-3 p-6">
        <div className="flex items-center gap-2 text-[var(--danger-fg)]">
          <ShieldAlert className="h-5 w-5" />
          <h2 className="text-base font-bold">Akses Dibatasi</h2>
        </div>
        <p className="text-sm text-[var(--text-muted)]">
          {targetForbidden
            ? "Hanya Pemilik Usaha yang dapat mengubah peran atau penugasan outlet akun Pemilik Usaha."
            : "Manajemen staf hanya dapat diakses oleh Pemilik Usaha atau Admin Outlet."}
        </p>
        <Link href="/settings/staff" className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]">
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Daftar Staf
        </Link>
      </SurfaceCard>
    );
  }
  if (mode === "edit" && memberQ.isLoading) {
    return <StickyFormSkeleton />;
  }
  if (mode === "edit" && memberQ.isError) {
    return <ErrorState message={memberQ.error.message} onRetry={() => void memberQ.refetch()} />;
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title={mode === "create" ? "Tambah Anggota Staf" : `Edit Staf: ${memberData?.full_name ?? ""}`}
        subtitle={
          mode === "create"
            ? "Undang staf terdaftar atau buat akun baru beserta peran akses dan penugasan cabang."
            : "Perbarui peran akses, status keanggotaan aktif, dan cakupan outlet staf."
        }
        backHref="/settings/staff"
        backLabel="Kembali ke Manajemen Staf"
        actions={
          <StatusBadge
            label={mode === "create" ? "Undang / Tambah Staf" : isActive ? "Aktif" : "Nonaktif"}
            tone={mode === "create" ? "info" : isActive ? "success" : "neutral"}
            dot
          />
        }
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <form onSubmit={handleSubmit}>
        <StickyFormLayout
          sidebar={
            <StaffFormSidebar
              mode={mode}
              selectedRoleMeta={selectedRoleMeta}
              selectedOutletCount={selectedOutletIds.length}
              quota={quotaQ.data?.data}
              quotaError={quotaQ.isError}
              isPending={createMutation.isPending || saveMutation.isPending}
            />
          }
        >
          <SectionCard
            step={1}
            title={mode === "create" ? "Identitas Akun Staf" : "Profil Anggota"}
            subtitle={
              mode === "create"
                ? "Masukkan email staf terdaftar, atau centang opsi pembuatan akun baru."
                : "Peran dan status keanggotaan dapat disesuaikan sesuai tanggung jawab operasional."
            }
            className="space-y-4"
          >

            {mode === "create" ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="staff-email" className="block text-xs font-semibold text-[var(--text)]">Email Staf *</label>
                  <input
                    id="staff-email"
                    type="email"
                    required
                    placeholder="kasir@bakeryanda.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 px-3.5 py-2.5 text-xs">
                  <input type="checkbox" checked={createNewAccount} onChange={(e) => setCreateNewAccount(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                  <span>
                    <span className="block font-semibold text-[var(--text)]">Buat akun staf baru jika email belum terdaftar</span>
                    <span className="block text-[var(--text-muted)]">Kata sandi sementara di-hash Argon2id — sarankan staf mengganti setelah masuk.</span>
                  </span>
                </label>
                {createNewAccount ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="staff-full-name" className="block text-xs font-semibold text-[var(--text)]">Nama Lengkap *</label>
                      <input id="staff-full-name" required placeholder="Nama lengkap staf" value={fullName} onChange={(e) => setFullName(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none" />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="staff-password" className="block text-xs font-semibold text-[var(--text)]">Kata Sandi Sementara *</label>
                      <input id="staff-password" type="password" autoComplete="new-password" minLength={8} required placeholder="Minimal 8 karakter" value={password} onChange={(e) => setPassword(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none" />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : memberData ? (
              <div className="space-y-3">
                <div className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Nama Lengkap</p>
                    <p className="text-sm font-semibold text-[var(--text)]">{memberData.full_name}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Email Akun</p>
                    <p className="text-sm text-[var(--text)]">{memberData.email ?? "-"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">ID Pengguna</p>
                    <p className="font-mono text-xs text-[var(--text-muted)]">{formatShortId(memberData.user_id)}</p>
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 px-3.5 py-2.5 text-xs">
                  <input type="checkbox" checked={isActive} disabled={targetLockedAsLastOwner} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                  <span>
                    <span className="block font-semibold text-[var(--text)]">Keanggotaan Aktif</span>
                    <span className="block text-[var(--text-muted)]">
                      {targetLockedAsLastOwner
                        ? "Tidak dapat dinonaktifkan karena satu-satunya Pemilik Usaha aktif."
                        : "Staf nonaktif langsung ditolak mengakses data tenant."}
                    </span>
                  </span>
                </label>
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            step={2}
            title="Peran & Penugasan Outlet"
            subtitle="Tentukan hak akses RBAC dan cabang tempat staf bertugas."
            className="space-y-4"
          >
            <CraftSelect id="staff-role" label="Peran Akses *" value={role} onChange={setRole} options={roleOptions} disabled={targetLockedAsLastOwner} />
            {targetLockedAsLastOwner ? (
              <p className="text-xs text-[var(--warning-fg)]">Peran terkunci karena akun ini adalah satu-satunya Pemilik Usaha aktif.</p>
            ) : null}

            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text)]">Penugasan Outlet</h3>
                  <p className="text-xs text-[var(--text-muted)]">Kosongkan bila akses berlaku untuk seluruh cabang.</p>
                </div>
                {outlets.length > 0 ? (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setSelectedOutletIds(outlets.map((o) => o.id))} className="text-xs font-semibold text-[var(--primary)] hover:underline">Pilih Semua</button>
                    <button type="button" onClick={() => setSelectedOutletIds([])} className="text-xs font-semibold text-[var(--text-muted)] hover:underline">Kosongkan</button>
                  </div>
                ) : null}
              </div>

              {outletsQ.isLoading ? (
                <SkeletonBlock className="h-20 w-full rounded-xl" />
              ) : outletsQ.isError ? (
                <ErrorState message={outletsQ.error.message} onRetry={() => void outletsQ.refetch()} />
              ) : outlets.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Belum ada outlet terdaftar.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {outlets.map((o) => {
                    const checked = selectedOutletIds.includes(o.id);
                    return (
                      <label
                        key={o.id}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition ${
                          checked
                            ? "border-[var(--primary)]/60 bg-[var(--primary)]/10"
                            : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/30"
                        }`}
                      >
                        <input type="checkbox" checked={checked} onChange={() => toggleOutlet(o.id)} className="h-4 w-4 accent-[var(--primary)]" />
                        <Store className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-[var(--text)]">{o.name}</span>
                          <span className="block font-mono text-[11px] text-[var(--text-muted)]">{o.code}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </SectionCard>
        </StickyFormLayout>
      </form>
    </section>
  );
}
