import { tenantRequest, type TenantAuthOptions } from "./api-client";

export interface ProductImageDto {
  id: string;
  product_id: string;
  media_asset_id: string;
  public_url: string;
  title?: string | null;
  sort_order: number;
  is_primary: boolean;
  created_at: string;
}

export interface MediaVersionDto {
  id: string;
  media_asset_id: string;
  version_no: number;
  object_key: string;
  public_url: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  sha256_hex?: string | null;
  changelog?: string | null;
  created_by_user_id?: string | null;
  created_at: string;
}

export function listProductImages(auth: TenantAuthOptions, productId: string) {
  return tenantRequest<ProductImageDto[]>(`/products/${productId}/images`, { method: "GET" }, auth);
}

export function replaceProductImages(
  auth: TenantAuthOptions,
  productId: string,
  items: { media_asset_id: string; sort_order: number; is_primary: boolean }[],
) {
  return tenantRequest<ProductImageDto[]>(
    `/products/${productId}/images`,
    { method: "PUT", body: JSON.stringify({ items }) },
    auth,
  );
}

export function listMediaVersions(auth: TenantAuthOptions, assetId: string) {
  return tenantRequest<MediaVersionDto[]>(`/media/${assetId}/versions`, { method: "GET" }, auth);
}

export function createMediaVersion(
  auth: TenantAuthOptions,
  assetId: string,
  payload: { source_asset_id: string; changelog?: string },
) {
  return tenantRequest<MediaVersionDto>(
    `/media/${assetId}/versions`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function rollbackMediaVersion(
  auth: TenantAuthOptions,
  assetId: string,
  versionId: string,
) {
  return tenantRequest<MediaVersionDto>(
    `/media/${assetId}/versions/${versionId}/rollback`,
    { method: "POST" },
    auth,
  );
}
