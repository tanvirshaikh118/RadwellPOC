/**
 * Public HTTP contract of the Catalog service (v1).
 * Consumers (the BFF, Search indexer) import these types only — never the implementation.
 * TODO: publish as OpenAPI and generate clients once more services exist.
 */

export type Condition = 'NEW' | 'NEW_SURPLUS' | 'REFURBISHED';

export interface Manufacturer {
  slug: string;
  name: string;
  description: string;
  productCount: number;
}

export interface Category {
  slug: string;
  name: string;
  parentSlug: string | null;
  sortOrder: number;
  /** Products directly in this category (not including descendants). */
  productCount: number;
}

export interface Sku {
  sku: string;
  condition: Condition;
  warrantyMonths: number;
}

export interface ProductImage {
  /** Relative to the media origin (e.g. "products/voltrex/vxib16-front.svg"); clients resolve it against their CDN. */
  path: string;
  alt: string;
}

export interface Product {
  id: number;
  partNumber: string;
  title: string;
  description: string;
  manufacturer: { slug: string; name: string };
  category: { slug: string; name: string };
  /** Root → leaf. */
  categoryPath: { slug: string; name: string }[];
  specifications: { name: string; value: string }[];
  /** Ordered gallery; first is the primary image. */
  images: ProductImage[];
  datasheetUrl: string | null;
  skus: Sku[];
  updatedAt: string;
}

export interface ProductSearchParams {
  q?: string | undefined;
  manufacturer?: string | undefined;
  category?: string | undefined;
  page: number;
  pageSize: number;
}

export interface FacetCount {
  slug: string;
  name: string;
  count: number;
}

export interface ProductSearchResult {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  facets: {
    manufacturers: FacetCount[];
    categories: FacetCount[];
  };
}
