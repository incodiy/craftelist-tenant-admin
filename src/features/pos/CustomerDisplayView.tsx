"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ItemThumbnail,
  Maximize2,
  Minimize2,
  Monitor,
  StatusBadge,
} from "@craftelist/ui/primitives";
import {
  ORDER_TYPE_LABELS,
  POS_DISPLAY_CHANNEL,
  POS_DISPLAY_REQUEST_STATE,
  formatClockInTz,
  formatDecimalRupiah,
  formatEtaTime,
  getTzShortLabel,
  loadDisplaySnapshot,
  type PosDisplaySnapshot,
} from "./pos-utils";

export function CustomerDisplayView() {
  const [snap, setSnap] = useState<PosDisplaySnapshot | null>(null);
  const [qrisBrokenUrl, setQrisBrokenUrl] = useState<string | null>(null);
  const [clock, setClock] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const tz = snap?.timezone;

  useEffect(() => {
    const tick = () => setClock(formatClockInTz(new Date(), tz, true));
    tick();
    const id = setInterval(tick, 1000);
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

  useEffect(() => {
    const cached = loadDisplaySnapshot();
    if (cached) setSnap(cached);

    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(POS_DISPLAY_CHANNEL);
    ch.onmessage = (ev: MessageEvent<unknown>) => {
      if (ev.data && typeof ev.data === "object" && "mode" in (ev.data as Record<string, unknown>)) {
        setSnap(ev.data as PosDisplaySnapshot);
      }
    };
    ch.postMessage({ type: POS_DISPLAY_REQUEST_STATE });
    return () => ch.close();
  }, []);

  const etaTime = formatEtaTime(snap?.estimatedReadyAt, tz);
  const tzLabel = getTzShortLabel(tz);
  const qrisFailed = Boolean(snap?.staticQrisUrl && qrisBrokenUrl === snap.staticQrisUrl);

  return (
    <div className="min-h-screen bg-[var(--canvas)] p-6 text-[var(--text)]">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-4 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {snap?.tenantName || "Layar Pelanggan POS"}
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            {snap?.outletName || "Menunggu koneksi dari jendela Web POS Kasir..."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge
            label={snap ? "Terhubung ke Kasir" : "Siaga"}
            tone={snap ? "success" : "neutral"}
            dot
          />
          <span className="font-mono text-lg font-bold tabular-nums text-[var(--primary)]">
            {clock}
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Keluar layar penuh" : "Layar penuh kiosk"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--primary)]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {!snap || snap.mode === "IDLE" ? (
        <div className="flex min-h-[72vh] flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <Monitor className="mb-4 h-16 w-16 text-[var(--primary)] opacity-80" />
          <h2 className="text-3xl font-bold">Selamat Datang</h2>
          <p className="mt-2 max-w-md text-base text-[var(--text-muted)]">
            Silakan sampaikan pesanan Anda kepada kasir. Ringkasan item, total tagihan, dan QRIS akan muncul otomatis di layar ini.
          </p>
        </div>
      ) : snap.mode === "RECEIPT" ? (
        <div className="flex min-h-[72vh] flex-col items-center justify-center rounded-3xl border border-[var(--success)]/40 bg-[var(--surface)] p-10 text-center shadow-lg">
          <CheckCircle2 className="mb-4 h-16 w-16 text-[var(--success-fg)]" />
          <h2 className="text-3xl font-bold">Terima Kasih!</h2>
          <p className="mt-2 text-base text-[var(--text-muted)]">
            Pesanan <strong className="font-mono text-[var(--text)]">{snap.orderNo}</strong> telah diterima.
          </p>
          {snap.queueLabel ? (
            <div className="mt-6 rounded-3xl border-2 border-[var(--primary)] bg-[var(--primary)]/10 px-12 py-6">
              <div className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Nomor Antrian Anda
              </div>
              <div className="mt-1 font-mono text-6xl font-extrabold text-[var(--primary)] tabular-nums">
                #{snap.queueLabel}
              </div>
              {etaTime ? (
                <div className="mt-2 text-sm text-[var(--text-muted)]">
                  Estimasi siap pukul <strong className="text-[var(--text)]">{etaTime} {tzLabel}</strong>
                </div>
              ) : null}
            </div>
          ) : null}
          <div className="mt-6 font-mono text-xl font-bold tabular-nums">
            Total Dibayar: {formatDecimalRupiah(snap.total)}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <section className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Ringkasan Pesanan</h2>
              <StatusBadge
                label={ORDER_TYPE_LABELS[snap.orderType] ?? snap.orderType}
                tone={snap.orderType === "PRE_ORDER" ? "warning" : "success"}
              />
            </div>
            <div className="divide-y divide-[var(--border)]">
              {snap.lines.map((line, i) => (
                <div key={i} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <ItemThumbnail src={line.imageUrl} alt={line.name} size="lg" itemType="FINISHED_GOOD" />
                    <div className="min-w-0">
                      <div className="text-lg font-semibold leading-snug">{line.name}</div>
                      {line.modifiers.length > 0 ? (
                        <div className="text-sm text-[var(--text-muted)]">
                          + {line.modifiers.join(", ")}
                        </div>
                      ) : null}
                      <div className="font-mono text-sm font-bold text-[var(--primary)]">
                        {line.qty}×
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 font-mono text-lg font-bold tabular-nums">
                    {formatDecimalRupiah(line.lineTotal)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <aside className="flex flex-col justify-between space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
            <div className="space-y-2.5 text-base">
              <div className="flex justify-between text-[var(--text-muted)]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatDecimalRupiah(snap.subtotal)}</span>
              </div>
              {Number(snap.discount) > 0 ? (
                <div className="flex justify-between text-[var(--success-fg)]">
                  <span>Diskon Promo</span>
                  <span className="font-mono tabular-nums">-{formatDecimalRupiah(snap.discount)}</span>
                </div>
              ) : null}
              {Number(snap.deliveryFee) > 0 ? (
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>Ongkos Kirim</span>
                  <span className="font-mono tabular-nums">{formatDecimalRupiah(snap.deliveryFee)}</span>
                </div>
              ) : null}
              {Number(snap.serviceCharge) > 0 ? (
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>Service Charge</span>
                  <span className="font-mono tabular-nums">{formatDecimalRupiah(snap.serviceCharge)}</span>
                </div>
              ) : null}
              {Number(snap.tax) > 0 ? (
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>Pajak</span>
                  <span className="font-mono tabular-nums">{formatDecimalRupiah(snap.tax)}</span>
                </div>
              ) : null}
              <div className="border-t border-[var(--border)] pt-4">
                <div className="text-sm text-[var(--text-muted)]">Total Tagihan</div>
                <div className="font-mono text-4xl font-extrabold text-[var(--primary)] tabular-nums">
                  {formatDecimalRupiah(snap.total)}
                </div>
              </div>
            </div>

            {snap.staticQrisUrl ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-center">
                <div className="mb-2 text-sm font-semibold">
                  Scan QRIS {snap.paymentMethodName ? `— ${snap.paymentMethodName}` : "untuk Membayar"}
                </div>
                {qrisFailed ? (
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)] p-4 text-xs text-[var(--warning-fg)]">
                    <AlertTriangle className="h-5 w-5" />
                    <span>Gambar QRIS belum tersedia. Minta kasir memperbarui gambar QRIS di Master Data › Metode Bayar.</span>
                  </div>
                ) : (
                  <img
                    src={snap.staticQrisUrl}
                    alt="QRIS Pembayaran"
                    onError={() => setQrisBrokenUrl(snap.staticQrisUrl ?? null)}
                    className="mx-auto h-56 w-56 rounded-xl border border-[var(--border)] bg-white object-contain p-2"
                  />
                )}
              </div>
            ) : null}

            {snap.mode === "PAYMENT" ? (
              <div className="rounded-2xl bg-[var(--primary)]/10 p-4 text-center text-sm font-semibold text-[var(--primary)]">
                Kasir sedang memproses pembayaran Anda{snap.paymentMethodName ? ` (${snap.paymentMethodName})` : ""}...
              </div>
            ) : null}
          </aside>
        </div>
      )}
    </div>
  );
}
