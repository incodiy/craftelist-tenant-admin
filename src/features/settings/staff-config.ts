export type TenantRole =
  | "OWNER"
  | "ADMIN_OUTLET"
  | "CASHIER"
  | "KITCHEN_WAREHOUSE"
  | "HR_ADMIN"
  | "FINANCE_ADMIN";

export type RoleBadgeTone = "success" | "info" | "warning" | "neutral";

export interface RoleMeta {
  value: TenantRole;
  label: string;
  description: string;
  tone: RoleBadgeTone;
  permissions: string[];
}

export const TENANT_ROLE_LIST: readonly TenantRole[] = [
  "OWNER",
  "ADMIN_OUTLET",
  "HR_ADMIN",
  "FINANCE_ADMIN",
  "CASHIER",
  "KITCHEN_WAREHOUSE",
];

export const ROLE_CATALOG: Record<TenantRole, RoleMeta> = {
  OWNER: {
    value: "OWNER",
    label: "Pemilik Usaha",
    description: "Akses penuh seluruh pengaturan, keuangan pribadi, laba rugi, dan gateway pembayaran.",
    tone: "success",
    permissions: [
      "Kelola seluruh cabang, staf & peran Pemilik Usaha",
      "Akses penuh Owner Cockpit, Laba Rugi (P&L) & kas PRIBADI",
      "Konfigurasi kredensial BYO Payment Gateway & ekspor HPP",
      "Pengaturan profil, pajak PB1/PPN & langganan",
    ],
  },
  ADMIN_OUTLET: {
    value: "ADMIN_OUTLET",
    label: "Admin Outlet",
    description: "Kelola operasional harian, katalog, stok, staf non-owner, dan kas bisnis.",
    tone: "info",
    permissions: [
      "Kelola master data, katalog, resep, stok & produksi",
      "Kelola staf Admin Outlet, Kasir & Dapur/Gudang",
      "Catat kas BISNIS, verifikasi pembayaran & ekspor operasional",
      "Dibatasi dari kas PRIBADI, P&L, & kredensial Payment Gateway",
    ],
  },
  CASHIER: {
    value: "CASHIER",
    label: "Kasir",
    description: "Fokus transaksi POS, buka/tutup shift kasir, dan pemrosesan pesanan pelanggan.",
    tone: "neutral",
    permissions: [
      "Transaksi Web/Desktop POS & sinkronisasi offline",
      "Buka/tutup shift kasir & verifikasi pembayaran pesanan",
      "Dibatasi dari biaya bahan/HPP, P&L, dan manajemen staf",
    ],
  },
  KITCHEN_WAREHOUSE: {
    value: "KITCHEN_WAREHOUSE",
    label: "Dapur & Gudang",
    description: "Menjalankan batch produksi, menerima pembelian, lot FEFO, dan stock opname.",
    tone: "warning",
    permissions: [
      "Produksi batch, sub-recipe, & pantau shortage bahan",
      "Catat pembelian bahan, lot FEFO, opname & transfer antar-outlet",
      "Dibatasi dari kas/keuangan, harga jual publik & manajemen staf",
    ],
  },
  HR_ADMIN: {
    value: "HR_ADMIN",
    label: "Admin SDM & HR",
    description: "Mengelola data karyawan, jadwal shift, absensi kiosk, cuti, lembur, dan payroll.",
    tone: "info",
    permissions: [
      "Kelola data karyawan, jadwal shift & verifikasi absensi",
      "Kelola cuti, lembur, kasbon & draf penggajian (dual-approval)",
      "Dibatasi dari kas BISNIS/PRIBADI, Laba Rugi, dan Payment Gateway",
    ],
  },
  FINANCE_ADMIN: {
    value: "FINANCE_ADMIN",
    label: "Admin Keuangan",
    description: "Mengelola buku kas bisnis, utang supplier, CapEx, dan akuntansi GL.",
    tone: "info",
    permissions: [
      "Kelola buku kas BISNIS, utang supplier (TEMPO) & aset CapEx",
      "Diblokir mutlak dari arus kas PRIBADI pemilik & Laba Rugi legacy",
      "Dibatasi dari kredensial BYO Payment Gateway & manajemen peran OWNER",
    ],
  },
};

export function isTenantRole(value: string | null | undefined): value is TenantRole {
  return Boolean(value && value in ROLE_CATALOG);
}

export function getRoleMeta(role: string | null | undefined): RoleMeta {
  if (isTenantRole(role)) return ROLE_CATALOG[role];
  return {
    value: "CASHIER",
    label: role?.trim() ? role.replace(/_/g, " ") : "Anggota",
    description: "Peran anggota tenant.",
    tone: "neutral",
    permissions: [],
  };
}

export function roleOptionsForActor(actorRole: string | null | undefined) {
  return TENANT_ROLE_LIST.filter((r) => r !== "OWNER" || actorRole === "OWNER").map((r) => ({
    value: r,
    label: ROLE_CATALOG[r].label,
    description: ROLE_CATALOG[r].description,
  }));
}

export function canManageMembers(role: string | null | undefined): boolean {
  return role === "OWNER" || role === "ADMIN_OUTLET";
}

export function canEditTargetMember(
  actorRole: string | null | undefined,
  targetRole: string | null | undefined,
): boolean {
  if (!canManageMembers(actorRole)) return false;
  if (targetRole === "OWNER" && actorRole !== "OWNER") return false;
  return true;
}

export function isLastActiveOwner(
  target: { role: string; is_active: boolean },
  activeOwnerCount: number,
): boolean {
  return target.role === "OWNER" && target.is_active && activeOwnerCount <= 1;
}

export function dedupIds(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export interface CreateStaffInput {
  email: string;
  createNewAccount: boolean;
  fullName: string;
  password: string;
  role: string;
}

export function validateCreateStaffForm(input: CreateStaffInput): string | null {
  const email = input.email.trim().toLowerCase();
  const parts = email.split("@");
  if (!email || parts.length !== 2 || !parts[0] || !parts[1]?.includes(".") || email.includes(" ")) {
    return "Format email staf tidak valid.";
  }
  if (!isTenantRole(input.role)) {
    return "Pilih peran staf yang valid.";
  }
  if (input.createNewAccount) {
    const name = input.fullName.trim();
    if (!name || name.length > 160) {
      return "Nama lengkap wajib diisi (1-160 karakter) untuk akun staf baru.";
    }
    if (input.password.length < 8) {
      return "Kata sandi sementara minimal 8 karakter.";
    }
  }
  return null;
}

export function diffMemberPatch(
  initial: { role: string; is_active: boolean },
  next: { role: string; is_active: boolean },
): { role?: string; is_active?: boolean } {
  const patch: { role?: string; is_active?: boolean } = {};
  if (initial.role !== next.role) patch.role = next.role;
  if (initial.is_active !== next.is_active) patch.is_active = next.is_active;
  return patch;
}

export function sameIdSet(a: readonly string[], b: readonly string[]): boolean {
  const da = dedupIds(a).sort();
  const db = dedupIds(b).sort();
  if (da.length !== db.length) return false;
  return da.every((val, idx) => val === db[idx]);
}

export function formatShortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}...` : id;
}

export function formatStaffDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}
