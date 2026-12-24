"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CraftInspector, CraftInspectTrigger } from "@craftelist/ui";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { StorefrontBrandingPreview } from "@/features/settings/StorefrontBrandingPreview";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";

interface TenantProfile {
  business_name: string;
  timezone: string;
  tax_enabled: boolean;
  tax_rate_pct: string;
  service_charge_pct: string;
}

export function TenantProfileForm() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const query = useQuery({
    queryKey: ["tenant", "profile", activeTenantId],
    queryFn: () => tenantRequest<TenantProfile>("/tenant/profile", { method: "GET" }, auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const [businessName, setBusinessName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Jakarta");
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxRate, setTaxRate] = useState("0");
  const [servicePct, setServicePct] = useState("0");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!query.data?.data) return;
    setBusinessName(query.data.data.business_name);
    setTimezone(query.data.data.timezone);
    setTaxEnabled(query.data.data.tax_enabled);
    setTaxRate(query.data.data.tax_rate_pct);
    setServicePct(query.data.data.service_charge_pct);
  }, [query.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      tenantRequest<TenantProfile>(
        "/tenant/profile",
        {
          method: "PATCH",
          body: JSON.stringify({
            business_name: businessName.trim(),
            timezone,
            tax_enabled: taxEnabled,
            tax_rate_pct: taxRate,
            service_charge_pct: servicePct,
          }),
        },
        auth,
      ),
    onSuccess: () => {
      setMsg("Profil bakery berhasil diperbarui.");
      void qc.invalidateQueries({ queryKey: ["tenant", "profile"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal memperbarui profil."),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengubah profil usaha." />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold underline">Buka Halaman Login</Link>
      </SurfaceCard>
    );
  }
  if (query.isLoading) return <SkeletonBlock className="h-32 w-full" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;

  return (
    <CraftInspector>
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="space-y-3 text-sm"
        >
          {msg ? <p className="text-xs text-[var(--text-muted)]">{msg}</p> : null}
          <CraftInspectTrigger id="storefront-branding-header">
            <input required placeholder="Nama Usaha" value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
          </CraftInspectTrigger>
          <CraftInspectTrigger id="storefront-branding-header">
            <input required placeholder="Zona Waktu" value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
          </CraftInspectTrigger>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={taxEnabled} onChange={(e) => setTaxEnabled(e.target.checked)} />
            <span>Aktifkan Pajak (PB1 / PPN)</span>
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <input placeholder="Tarif Pajak (%)" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
            <input placeholder="Service Charge (%)" value={servicePct} onChange={(e) => setServicePct(e.target.value)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
          </div>
          <ActionButton type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Menyimpan..." : "Simpan Profil"}
          </ActionButton>
        </form>
        <StorefrontBrandingPreview
          businessName={businessName}
          timezone={timezone}
          taxEnabled={taxEnabled}
          taxRatePct={taxRate}
          serviceChargePct={servicePct}
        />
      </div>
    </CraftInspector>
  );
}
