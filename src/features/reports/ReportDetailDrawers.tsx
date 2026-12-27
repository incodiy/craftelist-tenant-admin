"use client";

import Link from "next/link";
import {
  ActionButton,
  DetailDrawer,
  DetailKeyValueGrid,
  formatIdr,
} from "@craftelist/ui/primitives";
import type { HrReportRowDto, SalesReportPointDto } from "@/lib/reports-hub-api";

export function SalesRollupDetailDrawer({
  point,
  onClose,
}: {
  point: SalesReportPointDto | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(point)}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={point ? `Ringkasan Penjualan ${point.metric_date}` : "Detail Rollup"}
      subtitle="Data teragregasi harian dari transaksi aktual (daily_metric_rollups)."
      footer={
        <>
          <Link
            href="/orders"
            className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90"
          >
            Buka Daftar Pesanan →
          </Link>
          <ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>
        </>
      }
    >
      {point ? (
        <DetailKeyValueGrid
          items={[
            { label: "Tanggal", value: point.metric_date, mono: true },
            { label: "Jumlah Pesanan", value: `${point.orders_count} order`, mono: true },
            { label: "Omzet Kotor", value: formatIdr(point.gross_revenue), mono: true },
            { label: "Omzet Bersih", value: formatIdr(point.net_revenue), mono: true },
            { label: "Direct COGS", value: formatIdr(point.direct_cogs), mono: true },
            { label: "Beban Waste", value: formatIdr(point.waste_expense), mono: true },
            { label: "Fee Gateway", value: formatIdr(point.gateway_fee), mono: true, fullWidth: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}

export function HrReportDetailDrawer({
  row,
  onClose,
}: {
  row: HrReportRowDto | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(row)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={row ? `${row.full_name} (${row.employee_code})` : "Detail Karyawan"}
      subtitle={row ? `Cost Center: ${row.outlet_label}` : undefined}
      footer={
        <>
          {row ? (
            <Link
              href={`/hr/employees/${row.employee_id}/edit`}
              className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90"
            >
              Buka Profil Karyawan →
            </Link>
          ) : null}
          <ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>
        </>
      }
    >
      {row ? (
        <DetailKeyValueGrid
          items={[
            { label: "Kode Karyawan", value: row.employee_code, mono: true },
            { label: "Cost Center", value: row.outlet_label },
            { label: "Hari Hadir", value: `${row.present_days} hari`, mono: true },
            { label: "Terlambat", value: `${row.late_days} kali`, mono: true },
            { label: "Lembur Disetujui", value: `${row.overtime_minutes} menit`, mono: true },
            { label: "Lupa Clock-Out", value: `${row.missing_clockouts} kali`, mono: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}
