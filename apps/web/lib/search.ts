import type { SearchResultVM } from '@parts/contracts';
import { bffGet, first } from './bff';

type Raw = Record<string, string | string[] | undefined>;

/** Limits enforced by the BFF's SearchQuerySchema; keep in sync. */
const MAX_Q = 100;
const MAX_SLUG = 60;
const MAX_PAGE = 500;

/**
 * Normalises user-controlled query params so a malformed URL (page=abc, page=0, a
 * 150-char query…) yields a normal results page instead of a BFF 400 → error page.
 */
export function sanitizeListingParams(raw: Raw, forced: { manufacturer?: string; category?: string } = {}) {
  const q = first(raw.q)?.trim().slice(0, MAX_Q) || undefined;
  const slug = (v: string | undefined) => (v && v.length <= MAX_SLUG ? v : undefined);
  const pageNum = Number(first(raw.page));
  const page = Number.isInteger(pageNum) && pageNum >= 1 ? Math.min(pageNum, MAX_PAGE) : undefined;
  return {
    q,
    // Route-forced values are user-controlled too (/c/[slug]); the page itself 404s an unknown slug.
    manufacturer: slug(forced.manufacturer ?? first(raw.manufacturer)),
    category: slug(forced.category ?? first(raw.category)),
    page: page && page > 1 ? String(page) : undefined,
  };
}

/** Fetch a listing from the BFF. `forced` values (from the route) override query-string ones. */
export function fetchListing(raw: Raw, forced: { manufacturer?: string; category?: string } = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(sanitizeListingParams(raw, forced))) if (v) sp.set(k, v);
  return bffGet<SearchResultVM>(`/bff/search?${sp}`, { revalidate: 60 });
}
