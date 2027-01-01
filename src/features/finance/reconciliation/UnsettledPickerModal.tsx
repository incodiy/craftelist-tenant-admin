"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  ActionButton,
  DetailDrawer,
  ErrorState,
  formatIdr,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  listUnsettledPayments,
  type UnsettledGatewayPaymentDto,
} from "@/lib/gateway-recon-api";
import { channelTypeLabel, clearingAgingMeta } from "@/lib/gateway-recon-utils";
import { FinancePaginationBar } from "../FinancePaginationBar";

export function UnsettledPickerModal({
  auth,
  open,
  excludedPaymentIds,
  onClose,
  onPick,
}: {
  auth: TenantAuthOptions;
  open: boolean;
  excludedPaymentIds: Set<string>;
  onClose: () => void;
  onPick: (payment: UnsettledGatewayPaymentDto) => void;
}) {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const q = useQuery({
    queryKey: ["fin-recon", "picker", auth.tenantId, page, perPage, search],
    queryFn: () => listUnsettledPayments(auth, { page, per_page: perPage, search: search || undefined }),
    enabled: Boolean(open && auth.token && auth.tenantId),
  });

  const rows = q.data?.data ?? [];
  const total = q.data?.meta?.total ?? rows.length;

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title="Pilih Transaksi Online Belum Cair"
      subtitle="Menampilkan transaksi QRIS Dinamis, Virtual Account, & E-Wallet terverifikasi yang belum terikat settlement aktif."
      footer={<ActionButton type="button" variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      <div className="space-y-3">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Cari nomor order atau referensi gateway..."
          className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
        />

        {q.isLoading ? (
          <SkeletonBlock className="h-44 w-full" />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
        ) : rows.length === 0 ? (
          <p className="rounded-xl border border-[var(--border)] p-6 text-center text-xs text-[var(--text-muted)]">
            Tidak ada transaksi online belum cair pada pencarian ini.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {rows.map((p) => {
              const alreadyPicked = excludedPaymentIds.has(p.id);
              const aging = clearingAgingMeta(p.clearing_bucket);
              return (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-[var(--primary)]">{p.order_no}</span>
                      <StatusBadge label={channelTypeLabel(p.channel_type)} tone="info" />
                      <StatusBadge label={aging.label} tone={aging.tone} />
                    </div>
                    <p className="font-mono text-[10px] text-[var(--text-muted)]">
                      {p.provider_ref ? `Ref: ${p.provider_ref}` : "Tanpa ref"} · {p.outlet_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right font-mono tabular-nums">
                      <p className="font-bold text-[var(--text)]">{formatIdr(p.signed_clearing_amount)}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">Fee {formatIdr(p.gateway_fee_amount)}</p>
                    </div>
                    <ActionButton
                      type="button"
                      disabled={alreadyPicked}
                      onClick={() => onPick(p)}
                      className="min-h-8 px-3 text-[11px]"
                    >
                      {alreadyPicked ? "Dipilih" : "Tambah"}
                    </ActionButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <FinancePaginationBar
          idPrefix="gw-picker"
          total={total}
          unitLabel="transaksi"
          page={page}
          perPage={perPage}
          onPageChange={setPage}
          onPerPageChange={setPerPage}
        />
      </div>
    </DetailDrawer>
  );
}
