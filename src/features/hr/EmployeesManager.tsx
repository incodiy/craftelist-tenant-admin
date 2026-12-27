"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CraftSlidingTabs,
  ErrorState,
  formatIdr,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { listEmployees, type EmployeeDto } from "@/lib/hr-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { HrOrgMastersTab } from "./HrOrgMastersTab";
import { HrPageShell } from "./HrSubNav";

type EmpRow = EmployeeDto & Record<string, unknown>;

const STATUS_TONE: Record<string, "success" | "warning" | "neutral"> = {
  ACTIVE: "success",
  RESIGNED: "neutral",
  INACTIVE: "warning",
};

export function EmployeesManager() {
  const router = useRouter();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const [tab, setTab] = useState<"employees" | "masters">("employees");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const canViewEmployees = activeRole === "OWNER" || activeRole === "HR_ADMIN";

  const empQuery = useQuery({
    queryKey: ["hr", "employees", activeTenantId, activeOutletId ?? "all"],
    queryFn: () =>
      listEmployees(
        { token: accessToken, tenantId: activeTenantId },
        { page: 1, per_page: 100, outlet_id: outletIdParam },
      ),
    enabled: Boolean(accessToken && activeTenantId && canViewEmployees),
  });

  const rows = (empQuery.data?.data ?? []) as EmpRow[];
  const activeCount = rows.filter((r) => r.employment_status === "ACTIVE").length;
  const hqCount = rows.filter((r) => !r.cost_center_outlet_id).length;
  const pinCount = rows.filter((r) => r.has_kiosk_pin).length;

  const columns: CraftTableProps<EmpRow>["columns"] = [
    {
      key: "employee_code",
      label_id: "Karyawan",
      label_en: "Employee",
      sortable: true,
      render: (_v, row) => (
        <div className="min-w-0">
          <p className="text-xs font-bold text-[var(--text)]">{row.full_name}</p>
          <p className="font-mono text-[11px] text-[var(--text-muted)]">{row.employee_code}</p>
        </div>
      ),
    },
    {
      key: "department_name",
      label_id: "Departemen / Jabatan",
      label_en: "Department / Role",
      sortable: true,
      render: (_v, row) => (
        <div className="text-xs">
          <p className="font-medium text-[var(--text)]">{row.job_position_name ?? "-"}</p>
          <p className="text-[11px] text-[var(--text-muted)]">{row.department_name ?? "-"}</p>
        </div>
      ),
    },
    {
      key: "ptkp_status",
      label_id: "PTKP & NIK",
      label_en: "Tax",
      render: (_v, row) => (
        <div className="font-mono text-[11px]">
          <p className="font-semibold text-[var(--text)]">{row.ptkp_status}</p>
          <p className="text-[var(--text-muted)]">{row.nik_hint ?? "Belum diisi"}</p>
        </div>
      ),
    },
    {
      key: "base_salary",
      label_id: "Gaji Pokok",
      label_en: "Base Salary",
      align: "right",
      sortable: true,
      render: (val) => (
        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text)]">
          {formatIdr(String(val))}
        </span>
      ),
    },
    {
      key: "has_kiosk_pin",
      label_id: "Kiosk",
      label_en: "Kiosk",
      render: (_v, row) => (
        <div className="flex flex-wrap gap-1">
          <StatusBadge label={row.has_kiosk_pin ? "PIN" : "Tanpa PIN"} tone={row.has_kiosk_pin ? "success" : "neutral"} />
          {row.pin_locked_until && new Date(row.pin_locked_until) > new Date() ? (
            <StatusBadge label="Terkunci" tone="danger" />
          ) : null}
        </div>
      ),
    },
    {
      key: "employment_status",
      label_id: "Status",
      label_en: "Status",
      sortable: true,
      render: (val) => {
        const s = String(val);
        return <StatusBadge label={s} tone={STATUS_TONE[s] ?? "neutral"} dot />;
      },
    },
  ];

  const primaryBtn = (
    <Link
      href="/hr/employees/create"
      className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] shadow-sm transition hover:opacity-90"
    >
      + Tambah Karyawan
    </Link>
  );

  if (!accessToken || !activeTenantId) {
    return (
      <HrPageShell title="Data Karyawan" subtitle="Kelola profil SDM, PII terenkripsi, dan akses absensi kiosk.">
        <SurfaceCard className="text-sm">
          Silakan <Link href="/login" className="font-semibold text-[var(--primary)] underline">masuk terlebih dahulu</Link>.
        </SurfaceCard>
      </HrPageShell>
    );
  }

  return (
    <HrPageShell
      title="Data Karyawan"
      subtitle="Dipisah dari Akun & Hak Akses (RBAC). PII (NIK/NPWP/rekening) dienkripsi AES-256-GCM di server."
      action={canViewEmployees && tab === "employees" ? primaryBtn : undefined}
    >
      <CraftSlidingTabs
        tabs={[
          { id: "employees" as const, label: "Daftar Karyawan" },
          { id: "masters" as const, label: "Departemen, Jabatan & Shift" },
        ]}
        activeId={tab}
        ariaLabel="Tab Data Karyawan"
        onChange={setTab}
      />

      {tab === "masters" ? (
        <HrOrgMastersTab />
      ) : !canViewEmployees ? (
        <SurfaceCard className="text-sm text-[var(--text-muted)]">
          Data karyawan dan gaji pokok hanya dapat diakses oleh peran <strong>Pemilik Usaha</strong> atau{" "}
          <strong>Admin SDM &amp; HR</strong>.
        </SurfaceCard>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Karyawan" value={rows.length} tone="neutral" loading={empQuery.isLoading} />
            <StatCard label="Aktif" value={activeCount} tone="success" loading={empQuery.isLoading} />
            <StatCard label="Alokasi HQ" value={hqCount} tone="primary" loading={empQuery.isLoading} />
            <StatCard label="PIN Kiosk Siap" value={pinCount} tone="info" loading={empQuery.isLoading} />
          </div>

          {empQuery.isError ? (
            <ErrorState message={empQuery.error.message} onRetry={() => void empQuery.refetch()} />
          ) : null}

          <CraftTable<EmpRow>
            tableId="tenant-hr-employees"
            tier="enterprise"
            language="id"
            data={rows}
            columns={columns}
            isLoading={empQuery.isLoading}
            searchPlaceholder="Cari nama atau kode karyawan..."
            emptyMessage="Belum ada data karyawan."
            enableExport
            exportFilename="craftelist-employees"
            enableColumnToggle
            enableRowDuplicate={false}
            enableAuditDrawer={false}
            onRefresh={() => void empQuery.refetch()}
            actions={(row) => (
              <RowActions onEdit={() => router.push(`/hr/employees/${row.id}/edit`)} />
            )}
          />
        </div>
      )}
    </HrPageShell>
  );
}
