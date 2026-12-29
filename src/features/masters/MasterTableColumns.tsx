"use client";

import type { CraftTableProps } from "@craftelist/ui/table";
import { ItemThumbnail, StatusBadge } from "@craftelist/ui/primitives";
import type { MasterRecord, MasterSlug } from "@/lib/masters-api";
import {
  formatDecimalTrimmed,
  formatRupiahInt,
  labelEnumValue,
} from "./masters-config";

export type MasterTableRow = MasterRecord & Record<string, unknown>;

export function getMasterColumns(slug: MasterSlug): CraftTableProps<MasterTableRow>["columns"] {
  switch (slug) {
    case "warehouses":
      return [
        {
          key: "code",
          label_id: "Kode",
          label_en: "Code",
          sortable: true,
          render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
        },
        {
          key: "name",
          label_id: "Nama Gudang",
          label_en: "Name",
          sortable: true,
          render: (_v, r) => (
            <div>
              <p className="text-xs font-semibold text-[var(--text)]">{String(r.name ?? "")}</p>
              <p className="text-[10px] text-[var(--text-muted)]">
                {r.outlet_name ? `Outlet: ${String(r.outlet_name)}` : "Gudang Umum / Lintas Outlet"}
              </p>
            </div>
          ),
        },
        {
          key: "is_central_kitchen",
          label_id: "Jenis",
          label_en: "Type",
          sortable: true,
          render: (v) => (
            <StatusBadge
              label={v ? "Dapur Pusat" : "Gudang Cabang"}
              tone={v ? "info" : "neutral"}
              dot
            />
          ),
        },
      ];
    case "storage-locations":
      return [
        {
          key: "code",
          label_id: "Kode Rak",
          label_en: "Code",
          sortable: true,
          render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
        },
        {
          key: "name",
          label_id: "Nama Lokasi & Gudang",
          label_en: "Location",
          sortable: true,
          render: (_v, r) => (
            <div>
              <p className="text-xs font-semibold text-[var(--text)]">{String(r.name ?? "")}</p>
              <p className="text-[10px] text-[var(--text-muted)]">
                {r.warehouse_name ? String(r.warehouse_name) : "—"}
              </p>
            </div>
          ),
        },
        {
          key: "temperature_zone",
          label_id: "Zona Suhu",
          label_en: "Temp Zone",
          sortable: true,
          render: (v) => (
            <StatusBadge
              label={v ? labelEnumValue(v) : "Umum"}
              tone={v === "FREEZER" ? "info" : v === "CHILLER" ? "warning" : "neutral"}
            />
          ),
        },
      ];
    case "categories":
      return [
        {
          key: "name",
          label_id: "Nama Kategori",
          label_en: "Name",
          sortable: true,
          render: (_v, r) => (
            <div>
              <p className="text-xs font-semibold text-[var(--text)]">{String(r.name ?? "")}</p>
              {r.parent_name ? (
                <p className="text-[10px] text-[var(--text-muted)]">Induk: {String(r.parent_name)}</p>
              ) : null}
            </div>
          ),
        },
        {
          key: "category_scope",
          label_id: "Cakupan",
          label_en: "Scope",
          sortable: true,
          render: (v) => <StatusBadge label={labelEnumValue(v)} tone="info" />,
        },
        {
          key: "sort_order",
          label_id: "Urutan",
          label_en: "Order",
          sortable: true,
          render: (v) => (
            <span className="font-mono text-xs tabular-nums text-[var(--text)]">{String(v ?? 0)}</span>
          ),
        },
      ];
    case "units":
      return [
        {
          key: "code",
          label_id: "Simbol / Kode",
          label_en: "Code",
          sortable: true,
          render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
        },
        {
          key: "name",
          label_id: "Nama Satuan",
          label_en: "Name",
          sortable: true,
          render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span>,
        },
        {
          key: "dimension",
          label_id: "Dimensi",
          label_en: "Dimension",
          sortable: true,
          render: (v) => <StatusBadge label={labelEnumValue(v)} tone="neutral" />,
        },
        {
          key: "is_base_unit",
          label_id: "Dasar",
          label_en: "Base",
          sortable: true,
          render: (v) => (
            <StatusBadge label={v ? "Satuan Dasar" : "Satuan Beli"} tone={v ? "success" : "neutral"} />
          ),
        },
      ];
    case "unit-conversions":
      return [
        {
          key: "from_unit_name",
          label_id: "Dari Satuan",
          label_en: "From",
          sortable: true,
          render: (_v, r) => (
            <span className="text-xs font-semibold text-[var(--text)]">
              1 {String(r.from_unit_name ?? "")}{" "}
              <span className="font-mono text-[10px] text-[var(--text-muted)]">({String(r.from_unit_code ?? "")})</span>
            </span>
          ),
        },
        {
          key: "factor",
          label_id: "Faktor Konversi",
          label_en: "Factor",
          sortable: true,
          render: (v) => (
            <span className="font-mono text-xs font-bold tabular-nums text-[var(--primary)]">
              × {formatDecimalTrimmed(v)}
            </span>
          ),
        },
        {
          key: "to_unit_name",
          label_id: "Ke Satuan",
          label_en: "To",
          sortable: true,
          render: (_v, r) => (
            <span className="text-xs text-[var(--text)]">
              {String(r.to_unit_name ?? "")}{" "}
              <span className="font-mono text-[10px] text-[var(--text-muted)]">({String(r.to_unit_code ?? "")})</span>
            </span>
          ),
        },
      ];
    case "suppliers":
      return [
        {
          key: "code",
          label_id: "Kode",
          label_en: "Code",
          sortable: true,
          render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
        },
        {
          key: "name",
          label_id: "Nama Pemasok",
          label_en: "Supplier",
          sortable: true,
          render: (_v, r) => (
            <div className="max-w-[210px]">
              <p className="truncate text-xs font-semibold text-[var(--text)]">{String(r.name ?? "")}</p>
              <p className="truncate text-[10px] text-[var(--text-muted)]">
                {[r.contact_name, r.phone].filter(Boolean).join(" · ") || "Kontak belum diisi"}
              </p>
            </div>
          ),
        },
        {
          key: "default_payment_terms_days",
          label_id: "Termin",
          label_en: "Terms",
          sortable: true,
          render: (v) => (
            <span className="font-mono text-xs tabular-nums text-[var(--text)]">
              {Number(v ?? 0) === 0 ? "Tunai (0 hr)" : `${String(v)} hari`}
            </span>
          ),
        },
      ];
    case "waste-reasons":
      return [
        {
          key: "code",
          label_id: "Kode",
          label_en: "Code",
          sortable: true,
          render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
        },
        {
          key: "name",
          label_id: "Alasan Waste",
          label_en: "Reason",
          sortable: true,
          render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span>,
        },
        {
          key: "affects_pnl_expense",
          label_id: "Beban P&L",
          label_en: "P&L",
          sortable: true,
          render: (v) => (
            <StatusBadge label={v ? "Masuk P&L" : "Non-P&L"} tone={v ? "warning" : "neutral"} />
          ),
        },
        {
          key: "is_active",
          label_id: "Status",
          label_en: "Status",
          sortable: true,
          render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot />,
        },
      ];
    case "payment-methods":
      return [
        {
          key: "name",
          label_id: "Metode Bayar",
          label_en: "Method",
          sortable: true,
          render: (_v, r) => (
            <div className="flex items-center gap-2.5">
              {r.static_qris_public_url ? (
                <ItemThumbnail src={String(r.static_qris_public_url)} alt={String(r.name ?? "")} size="sm" />
              ) : null}
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text)]">{String(r.name ?? "")}</p>
                <p className="font-mono text-[10px] text-[var(--text-muted)]">
                  {String(r.code ?? "")}
                  {r.account_number ? ` · ${String(r.account_number)}` : ""}
                </p>
              </div>
            </div>
          ),
        },
        {
          key: "channel_type",
          label_id: "Kanal",
          label_en: "Channel",
          sortable: true,
          render: (v) => <StatusBadge label={labelEnumValue(v)} tone="info" />,
        },
        {
          key: "is_offline_allowed",
          label_id: "POS Luring",
          label_en: "Offline",
          sortable: true,
          render: (v) => (
            <StatusBadge label={v ? "Bisa Luring" : "Butuh Internet"} tone={v ? "success" : "neutral"} />
          ),
        },
        {
          key: "is_active",
          label_id: "Status",
          label_en: "Status",
          sortable: true,
          render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot />,
        },
      ];
    case "expense-categories":
      return [
        {
          key: "code",
          label_id: "Kode",
          label_en: "Code",
          sortable: true,
          render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
        },
        {
          key: "name",
          label_id: "Kategori Biaya",
          label_en: "Category",
          sortable: true,
          render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span>,
        },
        {
          key: "default_allocation",
          label_id: "Alokasi (SP-07)",
          label_en: "Allocation",
          sortable: true,
          render: (v) => (
            <StatusBadge
              label={labelEnumValue(v)}
              tone={v === "BISNIS" ? "info" : "neutral"}
            />
          ),
        },
      ];
    case "delivery-zones":
      return [
        {
          key: "name",
          label_id: "Nama Zona & Outlet",
          label_en: "Zone",
          sortable: true,
          render: (_v, r) => (
            <div>
              <p className="text-xs font-semibold text-[var(--text)]">{String(r.name ?? "")}</p>
              <p className="text-[10px] text-[var(--text-muted)]">
                {r.outlet_name ? String(r.outlet_name) : "—"}
              </p>
            </div>
          ),
        },
        {
          key: "max_distance_km",
          label_id: "Radius",
          label_en: "Radius",
          sortable: true,
          render: (v) => (
            <span className="font-mono text-xs tabular-nums text-[var(--text)]">
              {v !== null && v !== undefined && String(v) !== "" ? `≤ ${formatDecimalTrimmed(v)} km` : "Bebas"}
            </span>
          ),
        },
        {
          key: "flat_fee",
          label_id: "Ongkir Flat",
          label_en: "Flat Fee",
          sortable: true,
          render: (v) => (
            <span className="font-mono text-xs font-bold tabular-nums text-[var(--primary)]">
              {formatRupiahInt(v)}
            </span>
          ),
        },
        {
          key: "is_active",
          label_id: "Status",
          label_en: "Status",
          sortable: true,
          render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot />,
        },
      ];
    case "couriers":
      return [
        {
          key: "code",
          label_id: "Kode",
          label_en: "Code",
          sortable: true,
          render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
        },
        {
          key: "name",
          label_id: "Kurir & Cakupan",
          label_en: "Courier",
          sortable: true,
          render: (_v, r) => (
            <div>
              <p className="text-xs font-semibold text-[var(--text)]">{String(r.name ?? "")}</p>
              <p className="text-[10px] text-[var(--text-muted)]">
                {r.outlet_name ? `Cabang: ${String(r.outlet_name)}` : "Semua Outlet"}
                {r.vehicle_info ? ` · ${String(r.vehicle_info)}` : ""}
              </p>
            </div>
          ),
        },
        {
          key: "courier_kind",
          label_id: "Jenis",
          label_en: "Kind",
          sortable: true,
          render: (v) => <StatusBadge label={labelEnumValue(v)} tone="info" />,
        },
        {
          key: "default_fee",
          label_id: "Tarif Default / ETA",
          label_en: "Default Fee",
          sortable: true,
          render: (v, r) => (
            <div>
              <span className="font-mono text-xs font-bold tabular-nums text-[var(--primary)]">
                {formatRupiahInt(v)}
              </span>
              <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                ±{String(r.estimated_minutes ?? 0)} mnt
              </p>
            </div>
          ),
        },
        {
          key: "is_active",
          label_id: "Status",
          label_en: "Status",
          sortable: true,
          render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot />,
        },
      ];
    case "substitution-groups":
      return [
        {
          key: "code",
          label_id: "Kode Grup",
          label_en: "Code",
          sortable: true,
          render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
        },
        {
          key: "name",
          label_id: "Nama Grup",
          label_en: "Name",
          sortable: true,
          render: (_v, r) => (
            <div>
              <p className="text-xs font-semibold text-[var(--text)]">{String(r.name ?? "")}</p>
              {r.description ? <p className="text-[10px] text-[var(--text-muted)]">{String(r.description)}</p> : null}
            </div>
          ),
        },
        {
          key: "usage_count",
          label_id: "Dipakai",
          label_en: "Usage",
          sortable: true,
          render: (v) => <span className="font-mono text-xs tabular-nums">{String(v ?? 0)} relasi</span>,
        },
        {
          key: "is_active",
          label_id: "Status",
          label_en: "Status",
          sortable: true,
          render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot />,
        },
      ];
  }
}
