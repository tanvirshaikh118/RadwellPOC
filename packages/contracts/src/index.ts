/**
 * Contracts between the BFF and its clients (web PWA, future mobile app).
 * These are *view models*: shaped for screens, not mirrors of domain services.
 */
import { z } from 'zod';

// ---------- Shared ----------

export const ConditionSchema = z.enum(['NEW', 'NEW_SURPLUS', 'REFURBISHED']);
export type Condition = z.infer<typeof ConditionSchema>;

export const CONDITION_LABELS: Record<Condition, string> = {
  NEW: 'New – Factory Sealed',
  NEW_SURPLUS: 'New Surplus',
  REFURBISHED: 'Refurbished',
};

export interface ManufacturerRef {
  slug: string;
  name: string;
}

export interface CategoryRef {
  slug: string;
  name: string;
}

export interface ImageVM {
  url: string;
  alt: string;
}

export interface FacetValue {
  value: string;
  label: string;
  count: number;
  selected: boolean;
}

// ---------- Navigation ----------

export interface CategoryNode extends CategoryRef {
  productCount: number;
  children: CategoryNode[];
}

export interface NavigationVM {
  categories: CategoryNode[];
  featuredManufacturers: (ManufacturerRef & { logoText: string; productCount: number })[];
}

// ---------- Search / listing ----------

export const SearchQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  manufacturer: z.string().max(60).optional(),
  category: z.string().max(60).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
});
export type SearchQuery = z.infer<typeof SearchQuerySchema>;

export interface ProductCardVM {
  url: string;
  partNumber: string;
  title: string;
  manufacturer: ManufacturerRef;
  category: CategoryRef;
  /** Primary image; null when the product has none. */
  image: ImageVM | null;
  availableConditions: Condition[];
  /** Lowest price across conditions; null when pricing is unavailable. */
  priceFrom: MoneyVM | null;
}

export interface SearchResultVM {
  query: SearchQuery;
  items: ProductCardVM[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  facets: {
    manufacturers: FacetValue[];
    categories: FacetValue[];
  };
}

// ---------- Product detail ----------

export interface MoneyVM {
  amount: number;
  currency: string;
  formatted: string;
}

export interface OfferVM {
  sku: string;
  condition: Condition;
  conditionLabel: string;
  warrantyMonths: number;
  price: MoneyVM | null;
  availability: {
    status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'UNKNOWN';
    label: string;
    quantity: number | null;
  };
  /** What the primary CTA should do for this offer. */
  action: 'ADD_TO_CART' | 'REQUEST_QUOTE';
}

export interface ProductPageVM {
  partNumber: string;
  title: string;
  description: string;
  manufacturer: ManufacturerRef;
  category: CategoryRef;
  breadcrumbs: { label: string; url: string }[];
  /** Ordered gallery; empty when the product has none. */
  images: ImageVM[];
  datasheetUrl: string | null;
  specifications: { name: string; value: string }[];
  offers: OfferVM[];
  related: ProductCardVM[];
  seo: {
    title: string;
    description: string;
    canonicalPath: string;
  };
  /** Sections the BFF could not fill because a downstream service failed. */
  degraded: ('pricing' | 'inventory' | 'related')[];
}

// ---------- Manufacturer ----------

export interface ManufacturerPageVM extends ManufacturerRef {
  description: string;
  productCount: number;
  categories: FacetValue[];
}

// ---------- Errors ----------

export interface ApiError {
  error: { code: 'NOT_FOUND' | 'BAD_REQUEST' | 'UPSTREAM_UNAVAILABLE' | 'INTERNAL'; message: string };
}

// ---------- Helpers ----------

/** Canonical product URL. Part numbers can contain '/', so they are URI-encoded. */
export function productPath(manufacturerSlug: string, partNumber: string): string {
  return `/p/${manufacturerSlug}/${encodeURIComponent(partNumber)}`;
}
