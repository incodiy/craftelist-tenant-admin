import type { MasterSlug } from "../../lib/masters-api";

export interface MasterTabMeta {
  slug: MasterSlug;
  label: string;
  singular: string;
  description: string;
  dedicatedForm?: boolean;
  guideItems: { term: string; description: string }[];
}

export const MASTER_TAB_LIST: readonly MasterTabMeta[] = [
  {
    slug: "warehouses",
    label: "Gudang",
    singular: "Gudang",
    description: "Kelola gudang bahan baku, dapur pusat, dan gudang cabang.",
    guideItems: [
      { term: "Dapur Pusat", description: "Gudang produksi utama yang dapat menyuplai banyak outlet." },
      { term: "Relasi Outlet", description: "Opsional untuk memisahkan stok cabang atau gudang pusat." },
    ],
  },
  {
    slug: "storage-locations",
    label: "Lokasi Rak",
    singular: "Lokasi Rak",
    description: "Titik simpan fisik seperti rak kering, chiller, atau freezer di tiap gudang.",
    guideItems: [
      { term: "Zona Suhu", description: "Membantu tim dapur memisahkan bahan kering, dingin, dan beku." },
    ],
  },
  {
    slug: "categories",
    label: "Kategori",
    singular: "Kategori",
    description: "Kelompok bahan persediaan dan produk jadi untuk katalog & laporan.",
    guideItems: [
      { term: "Cakupan", description: "Pilih Produk, Persediaan, atau Keduanya agar muncul di modul yang tepat." },
    ],
  },
  {
    slug: "units",
    label: "Satuan",
    singular: "Satuan",
    description: "Satuan ukur dasar dan satuan beli (gr, kg, ml, butir, sak, pcs).",
    guideItems: [
      { term: "Satuan Dasar", description: "Acuan perhitungan gramasi resep & HPP (gram/ml/pcs)." },
    ],
  },
  {
    slug: "unit-conversions",
    label: "Konversi",
    singular: "Aturan Konversi",
    description: "Rasio konversi otomatis antar satuan (mis. 1 kg = 1.000 gr).",
    guideItems: [
      { term: "Presisi 6 Desimal", description: "Menghindari selisih pembulatan saat pembelian kemasan besar." },
    ],
  },
  {
    slug: "suppliers",
    label: "Pemasok",
    singular: "Pemasok",
    description: "Direktori vendor bahan baku, kontak, alamat, dan termin bayar default.",
    dedicatedForm: true,
    guideItems: [
      { term: "Termin Bayar", description: "Menentukan jatuh tempo otomatis saat mencatat pembelian TEMPO." },
    ],
  },
  {
    slug: "waste-reasons",
    label: "Alasan Waste",
    singular: "Alasan Waste",
    description: "Standarisasi alasan gagal produksi, kedaluwarsa, atau retur rusak.",
    guideItems: [
      { term: "Dampak P&L", description: "Aktifkan bila waste harus dicatat sebagai beban di laporan laba rugi." },
    ],
  },
  {
    slug: "payment-methods",
    label: "Metode Bayar",
    singular: "Metode Bayar",
    description: "Kanal pembayaran kasir POS & Storefront (Tunai, QRIS Statis, Transfer, Gateway).",
    dedicatedForm: true,
    guideItems: [
      { term: "Mode Luring (SP-10)", description: "Hanya Tunai, QRIS Statis, & Transfer Manual yang bisa dipakai saat offline." },
      { term: "QRIS Statis", description: "Unggah gambar QRIS agar tampil otomatis pada halaman checkout Storefront." },
    ],
  },
  {
    slug: "expense-categories",
    label: "Kategori Biaya",
    singular: "Kategori Biaya",
    description: "Pos pengeluaran buku kas dan pemisahan alokasi Bisnis vs Pribadi (SP-07).",
    guideItems: [
      { term: "Bisnis vs Pribadi", description: "Alokasi Pribadi otomatis dikecualikan dari laporan laba rugi usaha." },
    ],
  },
  {
    slug: "delivery-zones",
    label: "Zona Kirim",
    singular: "Zona Kirim",
    description: "Radius layanan kurir dan ongkos kirim flat per outlet.",
    guideItems: [
      { term: "Tarif Flat", description: "Otomatis ditambahkan saat pelanggan memilih pengiriman di Storefront." },
    ],
  },
  {
    slug: "couriers",
    label: "Kurir & Pengiriman",
    singular: "Kurir",
    description: "Master kurir internal, ojek instan, dan ekspedisi yang terhubung ke POS & pesanan.",
    guideItems: [
      { term: "Cakupan Outlet", description: "Kosongkan outlet agar kurir berlaku di seluruh cabang bakery." },
      { term: "Ongkir Fallback", description: "Jika zona kirim tidak dipilih, tarif default kurir dihitung server-authoritative." },
    ],
  },
  {
    slug: "substitution-groups",
    label: "Grup Substitusi",
    singular: "Grup Substitusi",
    description: "Kelompok bahan yang saling menggantikan untuk perbandingan harga otomatis di Kalkulator HPP & Product Studio.",
    guideItems: [
      { term: "Sinkronisasi Kode", description: "Mengubah kode grup otomatis memperbarui teks deprecated pada bahan & resep terkait." },
      { term: "Anti-Duplikasi", description: "Grup yang masih dipakai tidak dapat dihapus sebelum relasinya dilepas." },
    ],
  },
];

export const COURIER_KIND_OPTIONS = [
  { value: "INTERNAL", label: "Kurir Internal Toko", description: "Armada milik bakery sendiri" },
  { value: "INSTANT_APP", label: "Instan (Ojek Online)", description: "GoSend, GrabExpress, Lalamove, dll." },
  { value: "EXPEDITION", label: "Ekspedisi", description: "JNE, SiCepat, Paxel, dll." },
];

export const CATEGORY_SCOPE_OPTIONS = [
  { value: "PRODUCT", label: "Produk Jadi", description: "Tampil di katalog jual & POS" },
  { value: "INVENTORY", label: "Bahan & Kemasan", description: "Tampil di persediaan & resep" },
  { value: "BOTH", label: "Keduanya", description: "Produk jadi sekaligus bahan baku" },
];

export const UNIT_DIMENSION_OPTIONS = [
  { value: "MASS", label: "Berat (Massa)", description: "Contoh: gr, kg, sak" },
  { value: "VOLUME", label: "Volume (Cair)", description: "Contoh: ml, liter" },
  { value: "COUNT", label: "Satuan Hitung", description: "Contoh: pcs, butir, loyang, pack" },
];

export const TEMPERATURE_ZONE_OPTIONS = [
  { value: "", label: "Tidak ditentukan" },
  { value: "AMBIENT", label: "Suhu Ruang (Ambient)" },
  { value: "CHILLER", label: "Chiller (0°C – 4°C)" },
  { value: "FREEZER", label: "Freezer (≤ −18°C)" },
];

export const PAYMENT_CHANNEL_OPTIONS = [
  { value: "CASH", label: "Tunai", description: "Pembayaran uang fisik di kasir" },
  { value: "STATIC_QRIS", label: "QRIS Statis", description: "Cetak/gambar QRIS tetap (butuh verifikasi)" },
  { value: "MANUAL_TRANSFER", label: "Transfer Bank Manual", description: "Rekening bank + unggah bukti bayar" },
  { value: "DYNAMIC_QRIS", label: "QRIS Dinamis", description: "Otomatis via payment gateway (butuh internet)" },
  { value: "VIRTUAL_ACCOUNT", label: "Virtual Account", description: "Otomatis via payment gateway (butuh internet)" },
  { value: "EWALLET", label: "E-Wallet", description: "Otomatis via payment gateway (butuh internet)" },
];

export const EXPENSE_ALLOCATION_OPTIONS = [
  { value: "BISNIS", label: "Bisnis (Masuk P&L)", description: "Biaya operasional usaha bakery" },
  { value: "PRIBADI", label: "Pribadi (Di Luar P&L)", description: "Penarikan pemilik / prive" },
];

const LABEL_MAP: Record<string, string> = {
  PRODUCT: "Produk Jadi",
  INVENTORY: "Bahan & Kemasan",
  BOTH: "Keduanya",
  MASS: "Berat",
  VOLUME: "Volume",
  COUNT: "Hitung",
  AMBIENT: "Suhu Ruang",
  CHILLER: "Chiller",
  FREEZER: "Freezer",
  CASH: "Tunai",
  STATIC_QRIS: "QRIS Statis",
  MANUAL_TRANSFER: "Transfer Manual",
  DYNAMIC_QRIS: "QRIS Dinamis",
  VIRTUAL_ACCOUNT: "Virtual Account",
  EWALLET: "E-Wallet",
  BISNIS: "Bisnis",
  PRIBADI: "Pribadi",
  INTERNAL: "Kurir Internal",
  INSTANT_APP: "Instan",
  EXPEDITION: "Ekspedisi",
};

export function labelEnumValue(raw: unknown): string {
  const key = String(raw ?? "").trim().toUpperCase();
  return LABEL_MAP[key] ?? (key || "—");
}

export function isMasterSlug(raw: string | null): raw is MasterSlug {
  return MASTER_TAB_LIST.some((t) => t.slug === raw);
}

export function getMasterTabMeta(slug: MasterSlug): MasterTabMeta {
  return MASTER_TAB_LIST.find((t) => t.slug === slug) ?? MASTER_TAB_LIST[0];
}

export function canManageMasters(role: string | null | undefined): boolean {
  const norm = (role ?? "").trim().toUpperCase();
  return norm === "OWNER" || norm === "ADMIN_OUTLET" || norm === "ADMIN";
}

export function formatDecimalTrimmed(raw: unknown): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return String(raw ?? "—");
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 6 }).format(n);
}

export function formatRupiahInt(raw: unknown): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return "Rp 0";
  return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n)}`;
}

/**
 * Returns only changed fields for PATCH requests (Anti-Silent-Reset).
 */
export function diffMasterPatch(
  initial: Record<string, unknown>,
  next: Record<string, unknown>,
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(next)) {
    const prev = initial[key];
    const normPrev = prev === undefined ? null : prev;
    const normNext = val === undefined ? null : val;
    if (JSON.stringify(normPrev) !== JSON.stringify(normNext)) {
      patch[key] = val;
    }
  }
  return patch;
}

export function validateLightMaster(
  slug: MasterSlug,
  v: Record<string, unknown>,
): string | null {
  const str = (k: string) => String(v[k] ?? "").trim();
  if (slug === "warehouses" || slug === "units" || slug === "waste-reasons" || slug === "expense-categories") {
    if (!str("code")) return "Kode wajib diisi.";
    if (!str("name")) return "Nama wajib diisi.";
  }
  if (slug === "storage-locations") {
    if (!str("warehouse_id")) return "Pilih gudang terlebih dahulu.";
    if (!str("code")) return "Kode lokasi wajib diisi.";
    if (!str("name")) return "Nama lokasi wajib diisi.";
  }
  if (slug === "categories") {
    if (!str("name")) return "Nama kategori wajib diisi.";
    if (!str("category_scope")) return "Pilih cakupan kategori.";
  }
  if (slug === "units" && !str("dimension")) return "Pilih dimensi satuan.";
  if (slug === "expense-categories" && !str("default_allocation")) return "Pilih alokasi default.";
  if (slug === "unit-conversions") {
    if (!str("from_unit_id") || !str("to_unit_id")) return "Pilih satuan asal dan tujuan.";
    if (str("from_unit_id") === str("to_unit_id")) return "Satuan asal dan tujuan tidak boleh sama.";
    const factor = Number(v.factor);
    if (!Number.isFinite(factor) || factor <= 0) return "Faktor konversi harus lebih dari 0.";
  }
  if (slug === "delivery-zones") {
    if (!str("outlet_id")) return "Pilih outlet terlebih dahulu.";
    if (!str("name")) return "Nama zona kirim wajib diisi.";
    const fee = Number(v.flat_fee);
    if (!Number.isFinite(fee) || fee < 0) return "Ongkir flat tidak boleh negatif.";
    if (str("max_distance_km")) {
      const km = Number(v.max_distance_km);
      if (!Number.isFinite(km) || km < 0) return "Jarak maksimum tidak boleh negatif.";
    }
  }
  if (slug === "couriers") {
    if (!str("code")) return "Kode kurir wajib diisi.";
    if (!str("name")) return "Nama kurir wajib diisi.";
    if (!str("courier_kind")) return "Pilih jenis kurir.";
    const fee = Number(v.default_fee ?? 0);
    if (!Number.isFinite(fee) || fee < 0) return "Tarif default tidak boleh negatif.";
    const est = Number(v.estimated_minutes ?? 0);
    if (!Number.isFinite(est) || est < 0) return "Estimasi waktu antar tidak boleh negatif.";
  }
  if (slug === "substitution-groups") {
    if (!str("code")) return "Kode grup wajib diisi.";
    if (!str("name")) return "Nama grup wajib diisi.";
  }
  return null;
}
