"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  EmptyState,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";

interface PrivacyTicket {
  id: string;
  request_type: string;
  status: string;
}

export function PrivacyPanel() {
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [tickets, setTickets] = useState<PrivacyTicket[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const exportMutation = useMutation({
    mutationFn: () => tenantRequest<PrivacyTicket>("/auth/me/export", { method: "POST" }, auth),
    onSuccess: (res) => {
      setTickets((prev) => [res.data, ...prev]);
      setMsg("Permintaan ekspor data UU PDP telah diterima.");
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal mengajukan ekspor data."),
  });

  const deleteMutation = useMutation({
    mutationFn: () => tenantRequest<PrivacyTicket>("/auth/me/delete-request", { method: "POST" }, auth),
    onSuccess: (res) => {
      setConfirmDelete(false);
      setTickets((prev) => [res.data, ...prev]);
      setMsg("Permintaan penghapusan akun UU PDP telah diterima.");
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal mengajukan penghapusan akun."),
  });

  if (!accessToken) {
    return (
      <SurfaceCard>
        <EmptyState title="Sesi belum aktif" description="Masuk terlebih dahulu untuk mengajukan hak data UU PDP." />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold underline">Buka Halaman Login</Link>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-4">
      {msg ? <p className="text-xs text-[var(--text-muted)]">{msg}</p> : null}
      <div className="flex flex-wrap gap-2">
        <ActionButton disabled={exportMutation.isPending} onClick={() => exportMutation.mutate()}>
          Minta Ekspor Data
        </ActionButton>
        <ActionButton disabled={deleteMutation.isPending} onClick={() => setConfirmDelete(true)}>
          Ajukan Hapus Akun
        </ActionButton>
      </div>
      {tickets.map((t) => (
        <SurfaceCard key={t.id} className="flex items-center justify-between text-xs">
          <span className="font-mono">{t.id}</span>
          <StatusBadge label={`${t.request_type} · ${t.status}`} tone="info" />
        </SurfaceCard>
      ))}
      <ConfirmDialog
        open={confirmDelete}
        title="Ajukan Penghapusan Akun?"
        description="Sesuai UU PDP, permintaan penghapusan akan dicatat dan diproses oleh sistem."
        confirmLabel="Ajukan Hapus"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}
