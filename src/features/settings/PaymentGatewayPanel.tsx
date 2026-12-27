"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ConfirmDialog,
  CraftSlidingTabs,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  ShieldAlert,
  SlidersHorizontal,
  StatusBadge,
  SurfaceCard,
  Zap,
  type FeedbackState,
} from "@craftelist/ui/primitives";
import { PageHeader } from "@/components/PageHeader";
import { StickyFormLayout, StickyFormSkeleton } from "@/components/StickyFormLayout";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { readApiBaseUrl } from "@/lib/env";
import { useTenantContextStore } from "@/stores/tenant-context";
import { SettingsSubNav } from "./SettingsSubNav";
import { getRoleMeta } from "./staff-config";
import { GatewayChannelFeesSection } from "./gateway/GatewayChannelFeesSection";
import { GatewayCredentialsSection } from "./gateway/GatewayCredentialsSection";
import { GatewayProviderSection } from "./gateway/GatewayProviderSection";
import { GatewayStatusSidebar } from "./gateway/GatewayStatusSidebar";
import { GatewayWebhookLogsTab } from "./gateway/GatewayWebhookLogsTab";
import {
  gatewayApi,
  PROVIDER_META,
  slotToDraft,
  type ConnectionPingResult,
  type GatewayEnvId,
  type GatewayProviderId,
  type SlotDraftState,
  type WebhookOnceDto,
} from "./gateway/types";

const CraftSandboxHelperPanel = dynamic(
  () => import("@craftelist/ui/payment").then((m) => m.CraftSandboxHelperPanel),
  { ssr: false },
);

export function PaymentGatewayPanel() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = useMemo(
    () => ({ token: accessToken, tenantId: activeTenantId }),
    [accessToken, activeTenantId],
  );
  const isOwner = activeRole === "OWNER";
  const enabled = Boolean(accessToken && activeTenantId && isOwner);

  const [subTab, setSubTab] = useState<"config" | "logs" | "sandbox">("config");
  const [selectedProvider, setSelectedProvider] = useState<GatewayProviderId>("MIDTRANS");
  const [selectedEnv, setSelectedEnv] = useState<GatewayEnvId>("SANDBOX");
  const [draft, setDraft] = useState<SlotDraftState | null>(null);
  const [dirty, setDirty] = useState(false);
  const [lastPing, setLastPing] = useState<ConnectionPingResult | null>(null);
  const [onceResult, setOnceResult] = useState<WebhookOnceDto | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmProdSave, setConfirmProdSave] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const overviewQ = useQuery({
    queryKey: ["tenant", "gateway-overview", activeTenantId],
    queryFn: () => gatewayApi.overview(auth),
    enabled,
  });

  const activeSlot = useMemo(
    () =>
      overviewQ.data?.data.slots.find(
        (s) => s.provider === selectedProvider && s.environment === selectedEnv,
      ) ?? null,
    [overviewQ.data, selectedProvider, selectedEnv],
  );

  // Sync draft when switching slot or fresh overview arrives while clean.
  useEffect(() => {
    if (activeSlot && !dirty) {
      setDraft(slotToDraft(activeSlot));
      setLastPing(null);
    }
  }, [activeSlot, dirty]);

  // Warn browser tab close when unsaved edits exist.
  useUnsavedChangesGuard(dirty);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["tenant", "gateway-overview"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "gateway-logs"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "gateway-providers"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "masters"] });
  };

  const saveMut = useMutation({
    mutationFn: () => gatewayApi.saveSlot(auth, selectedProvider, selectedEnv, draft!),
    onSuccess: (res) => {
      setConfirmProdSave(false);
      setDirty(false);
      if (res.data.webhook_once) setOnceResult(res.data.webhook_once);
      setFeedback({
        kind: "success",
        text: `Konfigurasi ${PROVIDER_META[selectedProvider].name} (${selectedEnv}) berhasil disimpan (v${res.data.key_version}).`,
      });
      invalidate();
    },
    onError: (e) => {
      setConfirmProdSave(false);
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal menyimpan konfigurasi gateway.",
      });
    },
  });

  const pingMut = useMutation({
    mutationFn: () => gatewayApi.testConnection(auth, selectedProvider, selectedEnv),
    onSuccess: (res) => {
      setLastPing(res.data);
      setFeedback({
        kind: res.data.success ? "success" : "error",
        text: `Tes Koneksi (${res.data.latency_ms} ms): ${res.data.message}`,
      });
      invalidate();
    },
    onError: (e) =>
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal menjalankan Tes Koneksi.",
      }),
  });

  const resetFeesMut = useMutation({
    mutationFn: () => gatewayApi.resetFees(auth, selectedProvider, selectedEnv),
    onSuccess: (res) => {
      setDirty(false);
      const updated = res.data.slots.find(
        (s) => s.provider === selectedProvider && s.environment === selectedEnv,
      );
      if (updated) setDraft(slotToDraft(updated));
      setFeedback({ kind: "success", text: "Tarif kanal berhasil dikembalikan ke default provider." });
      invalidate();
    },
    onError: (e) =>
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal mereset tarif default.",
      }),
  });

  const rotateMut = useMutation({
    mutationFn: () => gatewayApi.rotateToken(auth, selectedProvider, selectedEnv),
    onSuccess: (res) => {
      setConfirmRotate(false);
      setOnceResult(res.data);
      setFeedback({
        kind: "success",
        text: `Webhook token ${PROVIDER_META[selectedProvider].name} (${selectedEnv}) dirotasi (v${res.data.key_version}).`,
      });
      invalidate();
    },
    onError: (e) => {
      setConfirmRotate(false);
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal merotasi token webhook.",
      });
    },
  });

  const manualMut = useMutation({
    mutationFn: (enabledNext: boolean) => gatewayApi.toggleManualTransfer(auth, enabledNext),
    onSuccess: (res) => {
      qc.setQueryData(["tenant", "gateway-overview", activeTenantId], res);
      const mt = res.data.manual_transfer;
      setFeedback({
        kind: "success",
        text: `Transfer Manual & QRIS Statis ${mt.is_enabled ? "diaktifkan" : "dinonaktifkan"} (${mt.active_count}/${mt.total_count} aktif) dan tersinkron ke Master Data.`,
      });
      invalidate();
    },
    onError: (e) =>
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal mengubah status Transfer Manual & QRIS Statis.",
      }),
  });

  const handleSelectSlot = (p: GatewayProviderId, env: GatewayEnvId) => {
    setSelectedProvider(p);
    setSelectedEnv(env);
    setDirty(false);
    setOnceResult(null);
    setFeedback(null);
    const nextSlot = overviewQ.data?.data.slots.find((s) => s.provider === p && s.environment === env);
    if (nextSlot) setDraft(slotToDraft(nextSlot));
    setLastPing(null);
  };

  const handlePatchDraft = (patch: Partial<SlotDraftState>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setDirty(true);
  };

  const handleCopy = (text: string, key: string) => {
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 1800);
      })
      .catch(() =>
        setFeedback({ kind: "error", text: "Gagal menyalin ke clipboard. Salin secara manual." }),
      );
  };

  const handleSaveClick = () => {
    if (!draft) return;
    if (selectedEnv === "PRODUCTION") {
      setConfirmProdSave(true);
    } else {
      saveMut.mutate();
    }
  };

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengatur pembayaran otomatis." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  if (!isOwner) {
    return (
      <section className="space-y-4">
        <SettingsSubNav />
        <SurfaceCard className="space-y-2 p-6">
          <div className="flex items-center gap-2 text-[var(--danger-fg)]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-bold">Eksklusif Pemilik Usaha</h2>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Kredensial Payment Gateway &amp; tarif MDR hanya dapat diakses oleh Pemilik Usaha. Peran Anda saat ini: {getRoleMeta(activeRole).label}.
          </p>
        </SurfaceCard>
      </section>
    );
  }

  const apiOrigin = readApiBaseUrl().replace(/\/+$/, "").replace(/\/api\/v1$/i, "");

  return (
    <section className="space-y-5">
      <PageHeader
        title="Pengaturan Payment Gateway"
        subtitle="Konfigurasi 6 slot terpisah (Midtrans, Xendit, Espay × Sandbox/Production), tarif gross-up server-authoritative, & audit log webhook."
        scopeBadge={<TenantScopeBadge />}
        actions={<StatusBadge label="Eksklusif Owner" tone="info" dot />}
      />

      <SettingsSubNav />

      <CraftSlidingTabs
        ariaLabel="Sub-tab Payment Gateway"
        activeId={subTab}
        onChange={setSubTab}
        tabs={[
          { id: "config", label: "Konfigurasi Provider", icon: <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" /> },
          { id: "logs", label: "Log Webhook & Tes", icon: <Activity className="h-3.5 w-3.5" aria-hidden="true" /> },
          ...(selectedEnv === "SANDBOX" && selectedProvider !== "ESPAY"
            ? [{ id: "sandbox" as const, label: "Helper Uji Sandbox", icon: <Zap className="h-3.5 w-3.5" aria-hidden="true" /> }]
            : []),
        ]}
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {subTab === "logs" ? (
        <GatewayWebhookLogsTab auth={auth} tenantId={activeTenantId} />
      ) : subTab === "sandbox" && selectedEnv === "SANDBOX" && selectedProvider !== "ESPAY" ? (
        <SurfaceCard className="space-y-3">
          <CraftSandboxHelperPanel
            provider={selectedProvider === "MIDTRANS" ? "midtrans" : "xendit"}
            environment="sandbox"
            locale="id"
          />
        </SurfaceCard>
      ) : overviewQ.isLoading || !overviewQ.data || !activeSlot || !draft ? (
        overviewQ.isError ? (
          <ErrorState message={overviewQ.error.message} onRetry={() => void overviewQ.refetch()} />
        ) : (
          <StickyFormSkeleton />
        )
      ) : (
        <StickyFormLayout
          sidebar={
            <GatewayStatusSidebar
              overview={overviewQ.data.data}
              slot={activeSlot}
              draft={draft}
              dirty={dirty}
              saving={saveMut.isPending}
              pinging={pingMut.isPending}
              rotating={rotateMut.isPending}
              lastPing={lastPing}
              onceResult={onceResult}
              apiOrigin={apiOrigin}
              copiedKey={copiedKey}
              onSelectSlot={handleSelectSlot}
              onSave={handleSaveClick}
              onPing={() => pingMut.mutate()}
              onRotate={() => setConfirmRotate(true)}
              onCopy={handleCopy}
            />
          }
        >
          <GatewayProviderSection
            overview={overviewQ.data.data}
            selectedProvider={selectedProvider}
            selectedEnv={selectedEnv}
            slot={activeSlot}
            draft={draft}
            manualPending={manualMut.isPending}
            copiedKey={copiedKey}
            onSelectProvider={(p) => handleSelectSlot(p, selectedEnv)}
            onSelectEnv={(env) => handleSelectSlot(selectedProvider, env)}
            onPatchDraft={handlePatchDraft}
            onToggleManualTransfer={(en) => manualMut.mutate(en)}
            onCopy={handleCopy}
          />
          <GatewayCredentialsSection
            provider={selectedProvider}
            environment={selectedEnv}
            slot={activeSlot}
            draft={draft}
            onPatchDraft={handlePatchDraft}
          />
          <GatewayChannelFeesSection
            auth={auth}
            provider={selectedProvider}
            draft={draft}
            resetPending={resetFeesMut.isPending}
            onPatchDraft={handlePatchDraft}
            onResetFees={() => resetFeesMut.mutate()}
          />
        </StickyFormLayout>
      )}

      <ConfirmDialog
        open={confirmProdSave}
        title={`Simpan Konfigurasi PRODUCTION (${PROVIDER_META[selectedProvider].name})?`}
        description="Perubahan pada slot Production akan memengaruhi transaksi dana asli. Pastikan prefix kunci dan Callback URL sudah terverifikasi."
        confirmLabel={saveMut.isPending ? "Menyimpan..." : "Ya, Simpan Production"}
        danger
        onCancel={() => setConfirmProdSave(false)}
        onConfirm={() => saveMut.mutate()}
      />

      <ConfirmDialog
        open={confirmRotate}
        title={`Rotasi Token Webhook ${PROVIDER_META[selectedProvider].name} (${selectedEnv})?`}
        description="URL callback lama untuk slot ini langsung tidak berlaku. Slot provider/environment lain tidak terpengaruh."
        confirmLabel={rotateMut.isPending ? "Merotasi..." : "Rotasi Sekarang"}
        onCancel={() => setConfirmRotate(false)}
        onConfirm={() => rotateMut.mutate()}
      />
    </section>
  );
}
