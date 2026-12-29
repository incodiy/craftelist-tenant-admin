import type { SubstitutionTier } from "./number-format";

export type ProductPlanStatus = "DRAFT" | "READY_FOR_LAUNCH" | "LAUNCHED" | "ARCHIVED";

export interface SubstitutionGroupMemberPreviewDto {
  inventory_item_id: string;
  sku_code: string;
  name: string;
  base_unit_code: string;
  reference_unit_cost: string;
  best_quote_unit_cost?: string | null;
  best_supplier_name?: string | null;
  quality_tier: SubstitutionTier;
  substitution_ratio: string;
  compatibility_note?: string | null;
}

export interface SubstitutionGroupDto {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  is_active: boolean;
  usage_count: number;
  member_count: number;
  members_preview: SubstitutionGroupMemberPreviewDto[];
}

export interface ItemSubstitutionMembershipInput {
  substitution_group_id: string;
  substitution_ratio?: string;
  quality_tier?: SubstitutionTier;
  is_default?: boolean;
  compatibility_note?: string | null;
}

export interface ItemSubstitutionMembershipDto {
  id: string;
  substitution_group_id: string;
  code: string;
  name: string;
  substitution_ratio: string;
  quality_tier: SubstitutionTier;
  is_default: boolean;
  compatibility_note?: string | null;
  member_count: number;
}

export interface SupplierItemPriceDto {
  id: string;
  supplier_id: string;
  supplier_code: string;
  supplier_name: string;
  inventory_item_id: string;
  item_sku_code: string;
  item_name: string;
  base_unit_code: string;
  purchase_unit_id?: string | null;
  purchase_unit_code?: string | null;
  pack_size_base_qty: string;
  pack_price: string;
  unit_price_base: string;
  lead_time_days?: number | null;
  moq_pack_qty?: string | null;
  is_active: boolean;
  is_expired: boolean;
  quoted_at: string;
  expires_at?: string | null;
  notes?: string | null;
}

export interface PoPriceStatsDto {
  lookback_days: number;
  po_sample_count: number;
  latest_po_unit_cost?: string | null;
  latest_po_date?: string | null;
  latest_supplier_name?: string | null;
  min_po_unit_cost?: string | null;
  max_po_unit_cost?: string | null;
  avg_po_unit_cost?: string | null;
}

export interface SubstitutionAlternativeDto {
  inventory_item_id: string;
  sku_code: string;
  name: string;
  base_unit_id: string;
  base_unit_code: string;
  conversion_factor_to_target: string;
  substitution_ratio: string;
  quality_tier: SubstitutionTier;
  compatibility_note?: string | null;
  normalized_reference_cost: string;
  best_supplier_quote_cost?: string | null;
  best_supplier_name?: string | null;
  best_quote_id?: string | null;
  best_moq_pack_qty?: string | null;
  best_moq_exceeds_batch: boolean;
}

export interface ItemPriceIntelligenceDto {
  inventory_item_id: string;
  sku_code: string;
  name: string;
  base_unit_id: string;
  base_unit_code: string;
  reference_unit_cost: string;
  preferred_supplier_id?: string | null;
  preferred_supplier_name?: string | null;
  substitution_group_id?: string | null;
  substitution_group_code?: string | null;
  substitution_group_name?: string | null;
  effective_substitution_group_id?: string | null;
  effective_substitution_group_code?: string | null;
  effective_substitution_group_name?: string | null;
  disable_substitution: boolean;
  group_member_count: number;
  po_history: PoPriceStatsDto;
  supplier_quotes: SupplierItemPriceDto[];
  substitution_alternatives: SubstitutionAlternativeDto[];
  skipped_candidate_warnings: string[];
}

export type BepLayerStatus =
  | "OK"
  | "INVALID_PRICE"
  | "NON_POSITIVE_MARGIN"
  | "ZERO_CAPITAL"
  | "ZERO_DAILY_TARGET";

export interface BepCapexAssetOptionDto {
  id: string;
  name: string;
  acquisition_cost: string;
  target_payback_months?: number | null;
}

export interface BepRecurringItemDto {
  id: string;
  name: string;
  raw_amount: string;
  cadence: string;
  monthly_amount: string;
}

export interface BepScenarioConfigDto {
  monthly_fixed_cost_override?: string | null;
  expense_share_pct?: string | null;
  capital_mode?: "capex" | "manual" | null;
  selected_capex_ids?: string[] | null;
  manual_capital?: string | null;
  capital_share_pct?: string | null;
  days_per_month?: number | null;
  daily_target_units?: string | null;
  target_payback_months?: string | null;
  payback_after_fixed_bep?: boolean | null;
}

export interface BepDefaultsDto {
  capex_assets: BepCapexAssetOptionDto[];
  total_capex_cost: string;
  recurring_available: boolean;
  recurring_expenses_monthly: string;
  recurring_items: BepRecurringItemDto[];
  recurring_unavailable_reason?: string | null;
  active_product_count: number;
  default_expense_share_pct: string;
  default_capital_share_pct: string;
}

export interface BepPreviewRequest {
  selling_price_unit: string;
  hpp_batch_high: string;
  variable_cost_per_unit: string;
  active_hpp_unit_high: string;
  monthly_fixed_cost: string;
  expense_share_pct?: string;
  capital_amount: string;
  capital_share_pct?: string;
  daily_target_units?: string | null;
  target_payback_months?: string | null;
  days_per_month?: number;
  payback_after_fixed_bep?: boolean;
}

export interface BepProjectionOutputDto {
  days_per_month_used: number;
  payback_after_fixed_bep_used: boolean;
  batch_status: BepLayerStatus;
  bep_batch_units?: number | null;
  batch_revenue_at_bep?: string | null;
  contribution_margin_unit: string;
  allocated_monthly_fixed_cost: string;
  monthly_ops_status: BepLayerStatus;
  bep_monthly_units?: number | null;
  bep_monthly_daily_avg?: string | null;
  net_profit_unit_high: string;
  effective_capital: string;
  payback_status: BepLayerStatus;
  payback_units?: number | null;
  estimated_payback_days?: number | null;
  estimated_payback_months?: string | null;
  required_units_per_day?: number | null;
}
