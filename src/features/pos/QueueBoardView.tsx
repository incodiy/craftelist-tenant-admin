"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  CraftSelect,
  EmptyState,
  ErrorState,
  Maximize2,
  Minimize2,
  SkeletonBlock,
  StatusBadge,
  Tv,
} from "@craftelist/ui/primitives";
import { readApiBaseUrl } from "@/lib/env";
import { getPosTenantProfile, listPosOutlets, type PosOutletOption } from "@/lib/pos-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { formatClockInTz, formatEtaTime, getTzShortLabel } from "./pos-utils";

interface PublicQueueItem {
  queue_label: string;
  order_type: string;
  status: string;
  estimated_ready_at?: string | null;
}

interface PublicQueueBoard {
  outlet_id: string;
  outlet_name: string;
  timezone?: string;
  queue_date: string;
  preparing: PublicQueueItem[];
  ready: PublicQueueItem[];
}

export function QueueBoardView() {
  const searchParams = useSearchParams();
  const urlSlug = searchParams.get("slug")?.trim() ?? "";
  const urlOutletId = searchParams.get("outlet_id")?.trim() ?? "";

  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const hydrate = useTenantContextStore((s) => s.hydrate);
  const [hydrated, setHydrated] = useState(false);
  const [slug, setSlug] = useState(urlSlug);
  const [tenantName, setTenantName] = useState("");
  const [outlets, setOutlets] = useState<PosOutletOption[]>([]);
  const [outletId, setOutletId] = useState(urlOutletId);
  const [board, setBoard] = useState<PublicQueueBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clock, setClock] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const tz = board?.timezone;
  const tzLabel = getTzShortLabel(tz);

  useEffect(() => {
    hydrate();
    setHydrated(true);
  }, [hydrate]);

  useEffect(() => {
    const tick = () => setClock(`${formatClockInTz(new Date(), tz)} ${getTzShortLabel(tz)}`);
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, [tz]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  }

  const auth = useMemo(() => (token && tenantId ? { token, tenantId } : null), [token, tenantId]);

  useEffect(() => {
    if (urlSlug) {
      setSlug(urlSlug);
      if (urlOutletId) setOutletId(urlOutletId);
      return;
    }
    if (!hydrated || !auth) {
      if (hydrated) setLoading(false);
      return;
    }
    Promise.all([getPosTenantProfile(auth), listPosOutlets(auth)])
      .then(([prof, oRes]) => {
        if (prof.data) {
          setSlug(prof.data.slug);
          setTenantName(prof.data.business_name);
        }
        const list = oRes.data ?? [];
        setOutlets(list);
        setOutletId((prev) => prev || list[0]?.id || "");
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Gagal memuat profil outlet.");
        setLoading(false);
      });
  }, [urlSlug, urlOutletId, hydrated, auth]);

  const fetchBoard = useCallback(async () => {
    if (!slug) return;
    setError(null);
    try {
      const base = readApiBaseUrl().replace(/\/api\/v1$/, "");
      const qs = outletId ? `?outlet_id=${encodeURIComponent(outletId)}` : "";
      const res = await fetch(
        `${base}/api/v1/public/tenants/${encodeURIComponent(slug)}/queue${qs}`,
        { cache: "no-store" },
      );
      const json = (await res.json()) as { success?: boolean; message?: string; data?: PublicQueueBoard };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message ?? `HTTP ${res.status}`);
      }
      setBoard(json.data);
      if (!outletId) setOutletId(json.data.outlet_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat papan antrian.");
    } finally {
      setLoading(false);
    }
  }, [slug, outletId]);

  useEffect(() => {
    if (!slug) return;
    void fetchBoard();
    const id = setInterval(() => void fetchBoard(), 10000);
    return () => clearInterval(id);
  }, [slug, outletId, fetchBoard]);

  if (hydrated && !urlSlug && !auth) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <EmptyState
            title="Buka dari Web POS atau Masuk Terlebih Dahulu"
            description="Gunakan tombol Antrian TV di Web POS agar tautan cabang (?slug=...) terisi otomatis tanpa perlu login ulang, atau masuk dengan sesi staf."
          />
          <Link
            href="/login"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)]"
          >
            Masuk →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--canvas)] p-6 text-[var(--text)]">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <Tv className="h-8 w-8 text-[var(--primary)]" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Papan Antrian — {tenantName || board?.outlet_name || slug || "Outlet"}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              {board?.outlet_name ? `${board.outlet_name} · ` : ""}
              {board?.queue_date ? `Tanggal ${board.queue_date} · ` : ""}
              Pembaruan otomatis setiap 10 detik · Bebas data pribadi (UU PDP)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {outlets.length > 0 ? (
            <CraftSelect
              id="queue-outlet-select"
              value={outletId}
              onChange={setOutletId}
              className="w-56"
              options={outlets.map((o) => ({ value: o.id, label: o.name }))}
            />
          ) : null}
          <StatusBadge label={clock} tone="info" dot />
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Keluar layar penuh" : "Layar penuh TV"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--primary)]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {error ? <ErrorState message={error} onRetry={() => void fetchBoard()} /> : null}

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2">
          <SkeletonBlock className="h-96 rounded-3xl" />
          <SkeletonBlock className="h-96 rounded-3xl" />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-3xl border border-[var(--warning)]/40 bg-[var(--surface)] p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-6 w-6 text-[var(--warning-fg)]" />
                <h2 className="text-2xl font-bold">Sedang Disiapkan</h2>
              </div>
              <StatusBadge label={`${board?.preparing.length ?? 0}`} tone="warning" />
            </div>
            {(board?.preparing.length ?? 0) === 0 ? (
              <p className="py-16 text-center text-base text-[var(--text-muted)]">
                Tidak ada pesanan dalam antrian persiapan.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {board?.preparing.map((item) => (
                  <div
                    key={item.queue_label}
                    className="rounded-2xl border border-[var(--warning)]/30 bg-[var(--warning-bg)] p-5 text-center"
                  >
                    <div className="font-mono text-4xl font-extrabold text-[var(--warning-fg)] tabular-nums">
                      #{item.queue_label}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
                      {item.order_type === "PRE_ORDER" ? "Pre-Order" : "Walk-In"}
                      {item.estimated_ready_at ? ` · ±${formatEtaTime(item.estimated_ready_at, tz)} ${tzLabel}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-[var(--success)]/40 bg-[var(--surface)] p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-6 w-6 text-[var(--success-fg)]" />
                <h2 className="text-2xl font-bold">Siap Diambil</h2>
              </div>
              <StatusBadge label={`${board?.ready.length ?? 0}`} tone="success" />
            </div>
            {(board?.ready.length ?? 0) === 0 ? (
              <p className="py-16 text-center text-base text-[var(--text-muted)]">
                Belum ada pesanan yang siap diambil saat ini.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {board?.ready.map((item) => (
                  <div
                    key={item.queue_label}
                    className="rounded-2xl border-2 border-[var(--success)] bg-[var(--success-bg)] p-6 text-center shadow-sm"
                  >
                    <div className="font-mono text-5xl font-extrabold text-[var(--success-fg)] tabular-nums">
                      #{item.queue_label}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
                      Silakan menuju meja pengambilan
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
