"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  Check,
  DetailDrawer,
  ErrorState,
  MoneyText,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";

interface CatalogVariantLite {
  id: string;
  sku_code: string;
  name: string;
  selling_price: string;
  is_active: boolean;
}

interface CatalogProductLite {
  id: string;
  name: string;
  variants: CatalogVariantLite[];
}

export type PickedBundleVariant = {
  product_variant_id: string;
  sku_code: string;
  product_name: string;
  variant_name: string;
  selling_price: string;
} & Record<string, unknown>;

export function PromoBundleItemPickerModal({
  open,
  auth,
  tenantId,
  selectedIds,
  onClose,
  onPick,
}: {
  open: boolean;
  auth: TenantAuthOptions;
  tenantId: string | null;
  selectedIds: string[];
  onClose: () => void;
  onPick: (item: PickedBundleVariant) => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["bundle-picker-products", tenantId, search, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), per_page: "20" });
      if (search.trim()) qs.set("search", search.trim());
      return tenantRequest<CatalogProductLite[]>(`/products?${qs.toString()}`, { method: "GET" }, auth);
    },
    enabled: Boolean(open && tenantId && auth.token),
  });

  const flatRows: PickedBundleVariant[] = (query.data?.data ?? []).flatMap((p) =>
    (p.variants ?? [])
      .filter((v) => v.is_active)
      .map((v) => ({
        product_variant_id: v.id,
        sku_code: v.sku_code,
        product_name: p.name,
        variant_name: v.name,
        selling_price: v.selling_price,
      })),
  );
  const total = query.data?.meta?.total ?? flatRows.length;
  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-3xl"
      title="Pilih Produk Paket Bundling"
      subtitle="Cari & pilih SKU produk yang wajib ada di keranjang agar voucher bundling dapat digunakan."
    >
      <div className="space-y-3 text-xs">
        <input
          type="search"
          placeholder="Cari nama produk atau kode SKU..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
        />

        {query.isError ? (
          <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
        ) : null}

        <CraftTable<PickedBundleVariant>
          tableId="promo-bundle-sku-picker"
          tier="enterprise"
          language="id"
          data={flatRows}
          isLoading={query.isLoading}
          searchPlaceholder="Filter halaman ini..."
          emptyMessage="Produk tidak ditemukan. Coba kata kunci lain atau pastikan varian aktif."
          onRefresh={() => void query.refetch()}
          columns={[
            {
              key: "product_name",
              label_id: "Produk & Varian",
              label_en: "Product & Variant",
              sortable: true,
              render: (_v, row) => (
                <div>
                  <p className="font-semibold text-[var(--text)]">{row.product_name}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{row.variant_name}</p>
                </div>
              ),
            },
            {
              key: "sku_code",
              label_id: "SKU",
              label_en: "SKU",
              sortable: true,
              render: (v) => <span className="font-mono text-[11px] text-[var(--text-muted)]">{String(v)}</span>,
            },
            {
              key: "selling_price",
              label_id: "Harga Jual",
              label_en: "Price",
              align: "right",
              render: (v) => <MoneyText value={String(v)} className="font-mono tabular-nums" />,
            },
          ]}
          actions={(row) => {
            const picked = selectedIds.includes(row.product_variant_id);
            return (
              <ActionButton
                type="button"
                variant={picked ? "secondary" : "primary"}
                disabled={picked}
                onClick={() => onPick(row)}
                className="min-h-8 px-2.5 text-[11px]"
              >
                {picked ? <><Check className="mr-1 inline h-3 w-3" />Dipilih</> : "+ Tambah"}
              </ActionButton>
            );
          }}
        />

        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>Halaman {page} / {totalPages}</span>
          <div className="flex gap-2">
            <ActionButton type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Sebelumnya
            </ActionButton>
            <ActionButton type="button" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Berikutnya
            </ActionButton>
          </div>
        </div>
      </div>
    </DetailDrawer>
  );
}
