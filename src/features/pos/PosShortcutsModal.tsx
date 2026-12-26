"use client";

import { DetailDrawer, HelpCircle, StatusBadge } from "@craftelist/ui/primitives";

const SHORTCUTS: Array<{ keys: string[]; title: string; description: string }> = [
  {
    keys: ["F1", "?"],
    title: "Buka / Tutup Daftar Pintasan",
    description: "Menampilkan panel bantuan pintasan keyboard ini kapan saja (di luar kolom input).",
  },
  {
    keys: ["F2"],
    title: "Fokus Pencarian & Barcode",
    description: "Langsung memindahkan kursor ke kotak cari nama, SKU, atau scan barcode.",
  },
  {
    keys: ["Enter"],
    title: "Tambah Hasil Scan Barcode",
    description: "Saat mengetik di kotak pencarian, tekan Enter untuk mencari & menambahkan SKU/barcode.",
  },
  {
    keys: ["F4"],
    title: "Bayar Sekarang",
    description: "Membuka dialog konfirmasi pembayaran saat keranjang terisi dan shift terbuka.",
  },
  {
    keys: ["F8"],
    title: "Ganti Mode Walk-In / Pre-Order",
    description: "Berpindah cepat antara transaksi langsung (Walk-In) dan pesanan terjadwal (Pre-Order).",
  },
  {
    keys: ["F9"],
    title: "Parkir Keranjang",
    description: "Menyimpan sementara keranjang aktif agar kasir dapat melayani pelanggan berikutnya.",
  },
  {
    keys: ["Esc"],
    title: "Tutup Dialog / Modal",
    description: "Menutup popup detail produk, modifier, pembayaran, struk, atau panel pintasan.",
  },
];

export function PosShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-lg"
      title="Pintasan Keyboard Web POS"
      subtitle="Gunakan tombol pintas berikut untuk mempercepat transaksi di meja kasir."
      badge={<StatusBadge label="F1 / ?" tone="info" />}
    >
      <div className="space-y-2">
        {SHORTCUTS.map((item) => (
          <div
            key={item.title}
            className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
                {item.title}
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                {item.description}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {item.keys.map((k) => (
                <kbd
                  key={k}
                  className="inline-flex min-w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-[11px] font-bold text-[var(--primary)] shadow-sm"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}
      </div>
    </DetailDrawer>
  );
}
