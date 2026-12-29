import type { FocusEvent, MouseEvent } from "react";
import type {
  CostSourceKind,
  PlanLineInputPayload,
  ProductPlanScenarioDto,
  SimulatePlanPayload,
} from "@/lib/product-studio-api";

export interface PlanFormLine {
  key: string;
  inventory_item_id: string;
  qty_per_base_recipe: string;
  scales_with_yield: boolean;
  is_packaging: boolean;
  substitution_group_id: string;
  disable_substitution: boolean;
  selected_supplier_price_id: string;
  override_unit_cost: string;
  notes: string;
}

export interface PlanScenarioFormState {
  name: string;
  recipe_multiplier: string;
  expected_yield_qty: string;
  bake_loss_pct: string;
  labor_low_pct: string;
  labor_high_pct: string;
  ops_low_pct: string;
  ops_high_pct: string;
  risk_pct: string;
  profit_low_pct: string;
  profit_high_pct: string;
  benchmark_margin_pct: string;
  selling_price_low: string;
  selling_price_high: string;
  po_quota_weight: string;
  fulfillment_mode: "MADE_TO_STOCK" | "MADE_TO_ORDER_PO" | "HYBRID";
  avg_order_qty: string;
  notes: string;
  lines: PlanFormLine[];
}

export const NUM_INPUT_CLS =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20";

export const TEXT_INPUT_CLS =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20";

export const FULFILLMENT_OPTIONS = [
  { value: "HYBRID", label: "Hybrid (Ready + PO)" },
  { value: "MADE_TO_STOCK", label: "Ready Stock" },
  { value: "MADE_TO_ORDER_PO", label: "Pre-Order (PO)" },
];

export const FULFILLMENT_LABELS: Record<string, string> = {
  HYBRID: "Hybrid (Ready + PO)",
  MADE_TO_STOCK: "Ready Stock",
  MADE_TO_ORDER_PO: "Pre-Order (PO)",
};

export const PLAN_STATUS_META: Record<
  string,
  { label: string; tone: "neutral" | "info" | "success" | "warning" }
> = {
  DRAFT: { label: "Draft R&D", tone: "neutral" },
  READY_FOR_LAUNCH: { label: "Siap Rilis", tone: "info" },
  LAUNCHED: { label: "Sudah Dirilis", tone: "success" },
  ARCHIVED: { label: "Diarsipkan", tone: "warning" },
};

export const COST_SOURCE_LABELS: Record<CostSourceKind, string> = {
  OVERRIDE: "Harga Manual",
  SELECTED_QUOTE: "Quote Supplier",
  PREFERRED_SUPPLIER_QUOTE: "Pemasok Utama",
  REFERENCE: "Referensi Katalog",
  SUB_RECIPE_EXPANDED: "Sub-Resep Live",
};

export const STUDIO_FIELD_GUIDES: Record<string, { title: string; body: string }> = {
  code: {
    title: "Kode Produk / Rencana (SKU R&D)",
    body: "Identitas unik produk selama di ruang R&D dan dipakai sebagai saran SKU saat diluncurkan ke katalog aktif. Klik Generate untuk membuat kode unik otomatis yang diverifikasi langsung ke database.",
  },
  category: {
    title: "Kategori Produk",
    body: "Diambil dari Master Data -> Kategori. Dipakai untuk mengelompokkan produk di POS, Storefront, dan laporan penjualan saat sudah dirilis.",
  },
  outputUnit: {
    title: "Satuan Hasil",
    body: "Diambil dari Master Data -> Satuan. Menentukan satuan jual per unit hasil batch (mis. pcs, loyang, box, atau cup).",
  },
  scenarioName: {
    title: "Nama Skenario",
    body: "Label versi resep untuk memudahkan perbandingan (mis. Premium, Standar, Ekonomis). Setelah tersimpan, Anda dapat mengkloning skenario untuk membandingkan biaya berdampingan.",
  },
  multiplier: {
    title: "Skala Resep (×)",
    body: "Pengali otomatis seluruh bahan yang dicentang 'Ikut Skala'. Contoh: 2× artinya bahan baku digandakan 2 kali lipat, tetapi kemasan tetap bila 'Ikut Skala' dimatikan.",
  },
  yield: {
    title: "Hasil / Batch (Yield)",
    body: "Jumlah produk jadi yang dihasilkan dari 1× resep dasar. HPP per unit = HPP Batch dibagi Hasil/Batch. Contoh: 1 loyang dipotong 8 potong -> isi 8.",
  },
  bakeLoss: {
    title: "Susut Panggang (%)",
    body: "Persentase bobot adonan yang hilang karena penguapan saat dipanggang/dikukus (umumnya 5–15% untuk kue/roti). Memengaruhi Berat Matang, Neto/Unit, dan Biaya per 100 g.",
  },
  prepTime: {
    title: "Estimasi Produksi (menit)",
    body: "Total waktu persiapan hingga matang dalam menit. Saat produk dirilis, nilai ini dipakai untuk estimasi antrian dapur & slot Pre-Order.",
  },
  fulfillment: {
    title: "Mode Pemenuhan",
    body: "Ready Stock = stok etalase siap jual. Pre-Order = dibuat saat dipesan & memakai kuota PO. Hybrid = bisa Ready Stock sekaligus menerima Pre-Order.",
  },
  sellLow: {
    title: "Target Harga Jual Rendah (Rp)",
    body: "Harga jual minimum (mis. harga promo/grosir/reseller). Sistem menguji apakah harga terendah ini masih aman di atas HPP Aktif agar tidak terjadi margin erosion.",
  },
  sellHigh: {
    title: "Target Harga Jual Tinggi (Rp)",
    body: "Harga jual maksimum (mis. harga eceran/bundling premium). Bersama harga rendah membentuk rentang proyeksi untung–rugi yang jujur.",
  },
  poWeight: {
    title: "Bobot Kuota PO",
    body: "Beban produksi per 1 unit pada kuota harian Pre-Order (bawaan 1). Contoh: kue tart besar butuh 3× waktu oven dibanding brownies -> isi 3.",
  },
  avgOrderQty: {
    title: "Rata-rata Qty / Order",
    body: "Asumsi jumlah unit yang dibeli pelanggan dalam 1 transaksi. Dipakai untuk membagi rata biaya flat payment gateway (mis. Rp 4.440 / 2 unit = Rp 2.220 beban per unit).",
  },
  qty: {
    title: "Jumlah Bahan per Resep Dasar",
    body: "Takaran bahan dalam satuan dasarnya (gr, ml, pcs, atau butir) untuk 1× resep dasar. Subtotal rupiah dihitung otomatis: Jumlah × Harga Satuan Aktif.",
  },
  subGroup: {
    title: "Grup Substitusi",
    body: "Diambil dari Master Data -> Grup Substitusi. Mengelompokkan bahan yang saling menggantikan (mis. Butter Anchor vs Margarin) untuk menghitung skenario Terbaik & Terburuk otomatis.",
  },
  overridePrice: {
    title: "Harga Manual (Rp/satuan dasar)",
    body: "Mengganti sementara harga bahan khusus untuk simulasi ini (bukan per kemasan/sak, melainkan per gr/ml/pcs). Prioritas harga: 1) Harga Manual -> 2) Quote Dipilih -> 3) Pemasok Utama -> 4) Referensi Katalog.",
  },
  isPackaging: {
    title: "Kemasan (Non-Pangan)",
    body: "Centang HANYA untuk box, dus, stiker, atau pita. Item kemasan tetap dihitung biayanya ke HPP, tetapi TIDAK masuk berat adonan/kue dan TIDAK kena susut panggang.",
  },
  scalesWithYield: {
    title: "Ikut Skala Resep (×)",
    body: "Bila dicentang, jumlah baris ikut dikalikan Skala Resep (×). Matikan jika jumlahnya tetap per batch (mis. 1 stiker brand atau 1 label batch).",
  },
  labor: {
    title: "Tenaga Kerja (%)",
    body: "Persentase estimasi biaya upah pembuat kue yang ditambahkan di atas total (Bahan + Kemasan). Rentang Rendah–Tinggi membentuk batas bawah & atas HPP.",
  },
  ops: {
    title: "Operasional (%)",
    body: "Persentase estimasi gas, listrik oven, air, dan sewa yang ditambahkan di atas total (Bahan + Kemasan).",
  },
  risk: {
    title: "Cadangan Risiko (%)",
    body: "Bantalan biaya untuk bahan terbuang, gosong, atau fluktuasi harga tak terduga (dihitung di atas total Bahan + Kemasan).",
  },
  profitTarget: {
    title: "Target Profit (%)",
    body: "Persentase markup yang diinginkan di atas HPP untuk membentuk rekomendasi harga jual (Rendah–Tinggi). Berbeda dengan Margin Benchmark yang dihitung dari harga jual.",
  },
  benchmarkMargin: {
    title: "Margin Benchmark Override (%)",
    body: "Kosongkan untuk mengikuti default di Pengaturan -> Profil & Pajak. Rumus Harga Saran: HPP Unit / (1 - Margin%). Contoh: HPP Rp 16.000 dengan margin 36% -> Rp 25.000.",
  },
};

export function formatRp(raw: string | number | null | undefined): string {
  const n = Number(raw ?? 0);
  if (!Number.isFinite(n)) return "Rp 0";
  return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(n))}`;
}

export function formatPct(raw: string | number | null | undefined): string {
  const n = Number(raw ?? 0);
  if (!Number.isFinite(n)) return "0.0%";
  return `${n.toFixed(1)}%`;
}

export function formatQty(raw: string | number | null | undefined): string {
  const n = Number(raw ?? 0);
  if (!Number.isFinite(n)) return "0";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(n);
}

export function formatMinutesLabel(raw: string | number): string {
  const m = Math.max(0, Math.round(Number(raw) || 0));
  if (m === 0) return "Belum diisi";
  if (m < 60) return `${m} menit`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h} jam` : `${h} jam ${rem} mnt`;
}

export function computeDeltaBadge(
  current: number,
  previous: number | null,
): { diff: number; label: string; tone: "danger" | "success" | "neutral" } | null {
  if (previous === null || !Number.isFinite(current) || !Number.isFinite(previous)) return null;
  const diff = Math.round(current - previous);
  if (Math.abs(diff) < 1) return null;
  return {
    diff,
    label: diff > 0 ? `↑ +${formatRp(diff)}` : `↓ -${formatRp(Math.abs(diff))}`,
    tone: diff > 0 ? "danger" : "success",
  };
}

/**
 * Generates a concise Indonesian concept/market draft derived solely from Identity inputs.
 */
export function buildConceptNotesDraft(params: {
  name: string;
  code: string;
  categoryName: string;
  unitLabel: string;
  fulfillmentMode: string;
}): string {
  const name = params.name.trim();
  const code = params.code.trim();
  const cat = params.categoryName.trim();
  const unit = params.unitLabel.trim();
  if (!name && !code && !cat && !unit) return "";
  const title = name ? `Rencana produk ${name}` : "Rencana produk baru";
  const codePart = code ? ` (${code})` : "";
  const catPart = cat ? ` pada kategori ${cat}` : "";
  const unitPart = unit ? `, dijual per ${unit}` : "";
  const modeLabel = FULFILLMENT_LABELS[params.fulfillmentMode] ?? "";
  const modePart = modeLabel ? ` dengan skema ${modeLabel}` : "";
  return `${title}${codePart}${catPart}${unitPart}${modePart}.`;
}

/**
 * Strips all non-digit characters for integer-only inputs (`type="number"` in Firefox allows letters).
 */
export function sanitizeIntInput(raw: string): string {
  return raw.replace(/\D+/g, "");
}

/**
 * Keeps only digits and at most one decimal separator (maps `,` to `.`).
 */
export function sanitizeDecimalInput(raw: string): string {
  const normalized = raw.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  const dotIdx = normalized.indexOf(".");
  if (dotIdx === -1) return normalized;
  return normalized.slice(0, dotIdx + 1) + normalized.slice(dotIdx + 1).replace(/\./g, "");
}

/**
 * Sanitizes a percentage input strictly below `100` (e.g. `bake_loss_pct`, `benchmark_margin_pct`).
 */
export function sanitizePercentInput(raw: string): string {
  const clean = sanitizeDecimalInput(raw);
  if (!clean) return "";
  const n = Number(clean);
  if (Number.isFinite(n) && n >= 100) return "99.99";
  return clean;
}

/**
 * Returns an Indonesian validation error message before firing `/simulate` (prevents 422 spam).
 */
export function getScenarioValidationError(form: PlanScenarioFormState): string | null {
  const mult = Number(form.recipe_multiplier || 0);
  if (!Number.isFinite(mult) || mult <= 0) return "Skala Resep (×) harus lebih besar dari 0.";
  const yld = Number(form.expected_yield_qty || 0);
  if (!Number.isFinite(yld) || yld <= 0) return "Hasil / Batch (Yield) harus lebih besar dari 0.";
  const loss = Number(form.bake_loss_pct || 0);
  if (!Number.isFinite(loss) || loss < 0 || loss >= 100) {
    return "Susut Panggang (%) harus di antara 0% sampai kurang dari 100% (umumnya 5–15%).";
  }
  if (form.benchmark_margin_pct.trim() !== "") {
    const bm = Number(form.benchmark_margin_pct);
    if (!Number.isFinite(bm) || bm < 0 || bm >= 100) {
      return "Margin Benchmark (%) harus di antara 0% sampai kurang dari 100%.";
    }
  }
  const sellLo = Number(form.selling_price_low || 0);
  const sellHi = Number(form.selling_price_high || 0);
  if (sellHi < sellLo) {
    return "Harga Jual Tinggi tidak boleh lebih kecil dari Harga Jual Rendah.";
  }
  return null;
}

/**
 * Automatically selects the input value on focus/click when empty or `<= 0`
 * so users can immediately type a replacement number without deleting `0` first.
 */
export const zeroSelectInputProps = {
  onFocus: (e: FocusEvent<HTMLInputElement>) => {
    const raw = e.currentTarget.value.trim();
    if (raw === "" || (Number.isFinite(Number(raw)) && Number(raw) <= 0)) {
      try { e.currentTarget.select(); } catch { /* ignore unsupported input selection */ }
    }
  },
  onMouseUp: (e: MouseEvent<HTMLInputElement>) => {
    const raw = e.currentTarget.value.trim();
    if (raw === "" || (Number.isFinite(Number(raw)) && Number(raw) <= 0)) {
      e.preventDefault();
      try { e.currentTarget.select(); } catch { /* ignore unsupported input selection */ }
    }
  },
};

export function makeEmptyLine(idx: number): PlanFormLine {
  return {
    key: `ln-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    inventory_item_id: "",
    qty_per_base_recipe: "100",
    scales_with_yield: true,
    is_packaging: false,
    substitution_group_id: "",
    disable_substitution: false,
    selected_supplier_price_id: "",
    override_unit_cost: "",
    notes: "",
  };
}

export function defaultScenarioForm(): PlanScenarioFormState {
  return {
    name: "Standar",
    recipe_multiplier: "1",
    expected_yield_qty: "1",
    bake_loss_pct: "0",
    labor_low_pct: "20",
    labor_high_pct: "30",
    ops_low_pct: "10",
    ops_high_pct: "20",
    risk_pct: "5",
    profit_low_pct: "30",
    profit_high_pct: "50",
    benchmark_margin_pct: "",
    selling_price_low: "0",
    selling_price_high: "0",
    po_quota_weight: "1",
    fulfillment_mode: "HYBRID",
    avg_order_qty: "1",
    notes: "",
    lines: [],
  };
}

export function scenarioToForm(sc: ProductPlanScenarioDto): PlanScenarioFormState {
  return {
    name: sc.name,
    recipe_multiplier: sc.recipe_multiplier,
    expected_yield_qty: sc.expected_yield_qty,
    bake_loss_pct: sc.bake_loss_pct,
    labor_low_pct: sc.labor_low_pct,
    labor_high_pct: sc.labor_high_pct,
    ops_low_pct: sc.ops_low_pct,
    ops_high_pct: sc.ops_high_pct,
    risk_pct: sc.risk_pct,
    profit_low_pct: sc.profit_low_pct,
    profit_high_pct: sc.profit_high_pct,
    benchmark_margin_pct: sc.benchmark_margin_pct ?? "",
    selling_price_low: sc.selling_price_low,
    selling_price_high: sc.selling_price_high,
    po_quota_weight: String(sc.po_quota_weight ?? 1),
    fulfillment_mode: sc.fulfillment_mode,
    avg_order_qty: String(sc.avg_order_qty ?? 1),
    notes: sc.notes ?? "",
    lines: sc.lines.map((l, idx) => ({
      key: l.id ?? `ln-${idx}-${l.inventory_item_id}`,
      inventory_item_id: l.inventory_item_id,
      qty_per_base_recipe: l.qty_per_base_recipe,
      scales_with_yield: l.scales_with_yield,
      is_packaging: l.is_packaging,
      substitution_group_id: l.substitution_group_id ?? "",
      disable_substitution: Boolean(l.disable_substitution),
      selected_supplier_price_id: l.selected_supplier_price_id ?? "",
      override_unit_cost: l.override_unit_cost ?? "",
      notes: l.notes ?? "",
    })),
  };
}

export function formLinesToPayload(lines: PlanFormLine[]): PlanLineInputPayload[] {
  return lines
    .filter((l) => l.inventory_item_id.trim().length > 0)
    .map((l, idx) => ({
      inventory_item_id: l.inventory_item_id,
      qty_per_base_recipe: l.qty_per_base_recipe.trim() || "0",
      scales_with_yield: l.scales_with_yield,
      is_packaging: l.is_packaging,
      substitution_group_id: l.disable_substitution ? null : l.substitution_group_id.trim() || null,
      disable_substitution: l.disable_substitution,
      selected_supplier_price_id: l.selected_supplier_price_id.trim() || null,
      override_unit_cost: l.override_unit_cost.trim() || null,
      sort_order: idx,
      notes: l.notes.trim() || null,
    }));
}

/**
 * Maps 3-state dropdown value (`DEFAULT` | `DISABLED` | `<uuid>`) to line fields.
 */
export function resolveSubGroupSelectValue(line: Pick<PlanFormLine, "substitution_group_id" | "disable_substitution">): string {
  if (line.disable_substitution) return "__DISABLED__";
  if (line.substitution_group_id.trim()) return line.substitution_group_id;
  return "__DEFAULT__";
}

export function applySubGroupSelectValue(raw: string): Pick<PlanFormLine, "substitution_group_id" | "disable_substitution"> {
  if (raw === "__DISABLED__") return { substitution_group_id: "", disable_substitution: true };
  if (raw === "__DEFAULT__" || !raw) return { substitution_group_id: "", disable_substitution: false };
  return { substitution_group_id: raw, disable_substitution: false };
}

export function formToSimulatePayload(
  code: string,
  form: PlanScenarioFormState,
): SimulatePlanPayload {
  return {
    sku_code: code.trim() || "PLAN-DRAFT",
    recipe_multiplier: form.recipe_multiplier.trim() || "1",
    expected_yield_qty: form.expected_yield_qty.trim() || "1",
    bake_loss_pct: form.bake_loss_pct.trim() || "0",
    labor_low_pct: form.labor_low_pct.trim() || "20",
    labor_high_pct: form.labor_high_pct.trim() || "30",
    ops_low_pct: form.ops_low_pct.trim() || "10",
    ops_high_pct: form.ops_high_pct.trim() || "20",
    risk_pct: form.risk_pct.trim() || "5",
    profit_low_pct: form.profit_low_pct.trim() || "30",
    profit_high_pct: form.profit_high_pct.trim() || "50",
    benchmark_margin_pct: form.benchmark_margin_pct.trim() || undefined,
    selling_price_low: form.selling_price_low.trim() || "0",
    selling_price_high: form.selling_price_high.trim() || "0",
    avg_order_qty: Math.max(1, Math.floor(Number(form.avg_order_qty) || 1)),
    lookback_days: 180,
    lines: formLinesToPayload(form.lines),
  };
}

export function formToScenarioPatch(form: PlanScenarioFormState): Record<string, unknown> {
  return {
    name: form.name.trim() || "Standar",
    recipe_multiplier: form.recipe_multiplier.trim() || "1",
    expected_yield_qty: form.expected_yield_qty.trim() || "1",
    bake_loss_pct: form.bake_loss_pct.trim() || "0",
    labor_low_pct: form.labor_low_pct.trim() || "20",
    labor_high_pct: form.labor_high_pct.trim() || "30",
    ops_low_pct: form.ops_low_pct.trim() || "10",
    ops_high_pct: form.ops_high_pct.trim() || "20",
    risk_pct: form.risk_pct.trim() || "5",
    profit_low_pct: form.profit_low_pct.trim() || "30",
    profit_high_pct: form.profit_high_pct.trim() || "50",
    benchmark_margin_pct: form.benchmark_margin_pct.trim() || undefined,
    clear_benchmark_margin: form.benchmark_margin_pct.trim() === "",
    selling_price_low: form.selling_price_low.trim() || "0",
    selling_price_high: form.selling_price_high.trim() || "0",
    po_quota_weight: Math.max(1, Math.floor(Number(form.po_quota_weight) || 1)),
    fulfillment_mode: form.fulfillment_mode,
    avg_order_qty: Math.max(1, Math.floor(Number(form.avg_order_qty) || 1)),
    notes: form.notes.trim() || undefined,
    lines: formLinesToPayload(form.lines),
  };
}
