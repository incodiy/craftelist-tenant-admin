// Modular OpenAPI-derived catalog API barrel re-export (Enh-20).
export {
  getInventoryItem,
  getInventoryItemsSummary,
  checkInventoryItemSku,
  type OpenApiInventoryItem,
} from "./inventory-items-api";
export {
  getProduct,
  getProductsSummary,
  checkProductSlug,
  updateProduct,
  getProductModifierGroups,
  setProductModifierGroups,
  listProductVariants,
  updateProductVariant,
  deleteProductVariant,
  type OpenApiProduct,
  type OpenApiProductVariant,
  type UpdateProductPayload,
  type UpsertVariantPayload,
  type ProductModifierGroupLinksDto,
} from "./products-api";
export {
  getModifierGroup,
  updateModifierGroup,
  deleteModifierGroup,
  getModifier,
  getModifiersSummary,
  type OpenApiModifierGroup,
  type OpenApiModifier,
  type UpdateModifierGroupPayload,
} from "./modifiers-api";
