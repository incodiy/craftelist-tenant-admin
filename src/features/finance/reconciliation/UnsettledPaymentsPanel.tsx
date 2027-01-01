"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  formatIdr,
  Plus,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  listUnsettledPayments,
  type UnsettledGatewayPaymentDto,
} from "@/lib/gateway-recon-api";
import { channelTypeLabel, clearingAgingMeta } from "@/lib/gateway-recon-utils";
import { FinancePaginationBar } from "../FinancePaginationBar";

type Row = UnsettledGatewayPaymentDto & Record<string, unknown>;

export function UnsettledPaymentsPanel({
  auth,
  outletId,
  canManage,
  onCreateFromSelected,
}: {
  auth: TenantAuthOptions;
  outletId?: string | null;
  canManage: boolean;
  onCreateFromSelected: (payments: UnsettledGatewayPaymentDto[]) => void;
}) {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [channel, setChannel] = useState("");
  const [selected, setSelected] = useState<Map<string, UnsettledGatewayPaymentDto>>(new Map());

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const q = useQuery({
    queryKey: ["fin-recon", "unsettled", auth.tenantId, outletId ?? "all", page, perPage, search, channel],
    queryFn: () =>
      listUnsettledPayments(auth, {
        page, per_page: perPage,
        search: search || undefined,
        channel_type: channel || undefined,
        outlet_id: outletId || undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const rows = (q.data?.data ?? []) as Row[];
  const total = q.data?.meta?.total ?? rows.length;

  function toggleRow(r: UnsettledGatewayPaymentDto) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(r.id)) next.delete(r.id);
      else next.set(r.id, r);
      return next;
    });
  }

  const columns: CraftTableProps<Row>["columns"] = [
    ...(canManage
      ? [{
          key: "id",
          label_id: "Pilih",
          label_en: "Pick",
          render: (_v: unknown, r: Row) => (
            <input
              type="checkbox"
              aria-label={`Pilih ${r.order_no}`}
              checked={selected.has(r.id)}
              onChange={() => toggleRow(r)}
              className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
            />
          ),
        }]
      : []),
    {
      key: "order_no",
      label_id: "Order & Referensi Gateway",
      label_en: "Order",
      render: (_v, r) => (
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold text-[var(--primary)]">{r.order_no}</p>
          <p className="truncate font-mono text-[10px] text-[var(--text-muted)]">
            {r.provider_ref ? `Ref: ${r.provider_ref}` : "Tanpa ref gateway"} · {r.outlet_name}
          </p>
        </div>
      ),
    },
    {
      key: "channel_type",
      label_id: "Kanal",
      label_en: "Channel",
      render: (_v, r) => (
        <div>
          <StatusBadge label={channelTypeLabel(r.channel_type)} tone="info" />
          <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">{r.payment_method_name}</p>
        </div>
      ),
    },
    {
      key: "clearing_bucket",
      label_id: "Umur Clearing",
      label_en: "Aging",
      render: (_v, r) => {
        const m = clearingAgingMeta(r.clearing_bucket);
        return <StatusBadge label={m.label} tone={m.tone} dot />;
      },
    },
    {
      key: "signed_clearing_amount",
      label_id: "Nominal Clearing",
      label_en: "Amount",
      align: "right",
      render: (_v, r) => (
        <div className="text-right font-mono tabular-nums">
          <p className="text-xs font-bold text-[var(--text)]">{formatIdr(r.signed_clearing_amount)}</p>
          <p className="text-[10px] text-[var(--text-muted)]">Est. Fee {formatIdr(r.gateway_fee_amount)}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <SurfaceCard className="flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="w-64 space-y-1 text-xs">
            <label htmlFor="unsettled-q" className="block font-semibold text-[var(--text-muted)]">Cari Transaksi</label>
            <input
              id="unsettled-q"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="No. order / ref gateway / kanal..."
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
            />
          </div>
          <div className="w-48">
            <CraftSelect
              id="unsettled-ch"
              label="Kanal Online"
              value={channel}
              onChange={(v) => { setChannel(v); setPage(1); }}
              options={[
                { value: "", label: "Semua Kanal Online" },
                { value: "DYNAMIC_QRIS", label: "QRIS Dinamis" },
                { value: "VIRTUAL_ACCOUNT", label: "Virtual Account" },
                { value: "EWALLET", label: "E-Wallet" },
              ]}
            />
          </div>
        </div>
        {canManage && selected.size > 0 ? (
          <ActionButton type="button" onClick={() => onCreateFromSelected(Array.from(selected.values()))}>
            <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Buat Settlement ({selected.size} dipilih)
          </ActionButton>
        ) : null}
      </SurfaceCard>

      {q.isError ? <ErrorState message={q.error.message} onRetry={() => void q.refetch()} /> : null}
      <CraftTable<Row>
        tableId="fin-recon-unsettled"
        tier="enterprise"
        language="id"
        data={rows}
        columns={columns}
        isLoading={q.isLoading}
        emptyMessage="Semua transaksi gateway online sudah direkonsiliasi."
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        onRefresh={() => void q.refetch()}
      />
      <FinancePaginationBar
        idPrefix="unsettled"
        total={total}
        unitLabel="transaksi"
        page={page}
        perPage={perPage}
        onPageChange={setPage}
        onPerPageChange={setPerPage}
      />
    </div>
  );
}
