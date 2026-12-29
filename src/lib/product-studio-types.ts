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
