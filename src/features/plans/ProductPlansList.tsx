"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  Plus,
  RotateCcw,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { ProductSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import {
  deleteProductPlan,
  listProductPlans,
  type ProductPlanSummaryDto,
} from "@/lib/product-studio-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { PLAN_STATUS_META } from "./plan-helpers";

type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function ProductPlansList() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const [statusFilter, setStatusFilter] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ProductPlanSummaryDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const isOwner = !activeRole || activeRole.toUpperCase() === "OWNER";

  const plansQ = useQuery({
    queryKey: ["tenant", "product-plans", activeTenantId, statusFilter],
    queryFn: () => listProductPlans(auth, statusFilter || undefined),
    enabled: Boolean(accessToken && activeTenantId && isOwner),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteProductPlan(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Rencana produk dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "product-plans"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus rencana produk.",
      });
    },
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk membuka Product Studio." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist
        </Link>
      </SurfaceCard>
    );
  }

  if (!isOwner) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Akses Khusus Owner"
          description="Product Studio memuat struktur harga supplier, HPP simulasi, dan proyeksi margin sensitif yang hanya dapat diakses oleh Owner."
        />
        <Link href="/catalog" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold">
          Kembali ke Katalog
        </Link>
      </SurfaceCard>
    );
  }

  const rows = plansQ.data?.data ?? [];
  const draftCount = rows.filter((r) => r.status === "DRAFT").length;
  const readyCount = rows.filter((r) => r.status === "READY_FOR_LAUNCH").length;
  const launchedCount = rows.filter((r) => r.status === "LAUNCHED").length;

  return (
    <section className="space-y-5">
      <PageHeader
        title="Rencana Produk (Product Studio)"
        subtitle="Meja kerja R&D untuk merancang komposisi bahan, membandingkan penawaran supplier, simulasi multi-skenario, lalu meluncurkan ke katalog aktif."
        scopeBadge={<TenantScopeBadge />}
        actions={
          <>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => void plansQ.refetch()}
              className="min-h-10 gap-1.5"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Muat Ulang
            </ActionButton>
            <ActionButton
              type="button"
              onClick={() => router.push("/catalog/plans/create")}
              className="min-h-10 gap-1.5"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Rencana Baru
            </ActionButton>
          </>
        }
      />

      <ProductSubNav />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Semua Rencana"
          value={plansQ.isLoading ? "—" : rows.length}
          tone="primary"
          active={statusFilter === ""}
          onClick={() => setStatusFilter("")}
        />
        <StatCard
          label="Draft R&D"
          value={plansQ.isLoading ? "—" : draftCount}
          tone="neutral"
          active={statusFilter === "DRAFT"}
          onClick={() => setStatusFilter("DRAFT")}
        />
        <StatCard
          label="Siap Rilis"
          value={plansQ.isLoading ? "—" : readyCount}
          tone="info"
          active={statusFilter === "READY_FOR_LAUNCH"}
          onClick={() => setStatusFilter("READY_FOR_LAUNCH")}
        />
        <StatCard
          label="Sudah Dirilis"
          value={plansQ.isLoading ? "—" : launchedCount}
          tone="success"
          active={statusFilter === "LAUNCHED"}
          onClick={() => setStatusFilter("LAUNCHED")}
        />
      </div>

      {plansQ.isError ? (
        <ErrorState message={plansQ.error.message} onRetry={() => void plansQ.refetch()} />
      ) : null}

      <SurfaceCard className="space-y-3">
        <CraftTable<ProductPlanSummaryDto & Record<string, unknown>>
          tableId="product-studio-plans"
          tier="enterprise"
          language="id"
          data={rows as Array<ProductPlanSummaryDto & Record<string, unknown>>}
          isLoading={plansQ.isLoading}
          searchPlaceholder="Cari nama atau kode rencana produk..."
          emptyMessage="Belum ada rencana produk R&D. Klik 'Rencana Baru' atau kloning resep dari Kalkulator HPP."
          onRefresh={() => void plansQ.refetch()}
          columns={[
            {
              key: "name",
              label_id: "Rencana Produk",
              label_en: "Plan",
              sortable: true,
              render: (_v, r) => (
                <div>
                  <p className="text-xs font-bold text-[var(--text)]">{r.name}</p>
                  <p className="font-mono text-[10px] text-[var(--text-muted)]">
                    {r.code || "Tanpa kode"} · {r.category_name} · {r.output_unit_code}
                  </p>
                </div>
              ),
            },
            {
              key: "scenario_count",
              label_id: "Skenario",
              label_en: "Scenarios",
              sortable: true,
              render: (v) => <span className="font-mono text-xs tabular-nums">{String(v ?? 0)} versi</span>,
            },
            {
              key: "estimated_prep_minutes",
              label_id: "Durasi Batch",
              label_en: "Prep Time",
              sortable: true,
              render: (v) => <span className="font-mono text-xs tabular-nums">{String(v ?? 0)} mnt</span>,
            },
            {
              key: "status",
              label_id: "Status",
              label_en: "Status",
              sortable: true,
              render: (v) => {
                const m = PLAN_STATUS_META[String(v)] ?? { label: String(v), tone: "neutral" as const };
                return <StatusBadge label={m.label} tone={m.tone} dot />;
              },
            },
          ]}
          actions={(row) => (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => router.push(`/catalog/plans/${row.id}`)}
                className="inline-flex h-8 items-center rounded-lg border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-2.5 text-[11px] font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)]/20"
              >
                Buka Studio
              </button>
              <RowActions
                onEdit={() => router.push(`/catalog/plans/${row.id}`)}
                editLabel="Buka Product Studio"
                onDelete={row.status === "LAUNCHED" ? undefined : () => setDeleteTarget(row)}
                deleteLabel="Hapus draft rencana"
              />
            </div>
          )}
        />
      </SurfaceCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus rencana "${deleteTarget?.name ?? ""}"?`}
        description="Rencana draft akan dihapus secara aman (soft delete). Produk atau resep live tidak terpengaruh."
        confirmLabel={delMut.isPending ? "Menghapus..." : "Hapus"}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delMut.mutate(deleteTarget.id)}
      />
    </section>
  );
}
