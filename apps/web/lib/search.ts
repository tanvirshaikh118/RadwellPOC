import type { SearchResultVM } from '@parts/contracts';
import { bffGet, first } from './bff';

type Raw = Record<string, string | string[] | undefined>;

/** Fetch a listing from the BFF. `forced` values (from the route) override query-string ones. */
export function fetchListing(raw: Raw, forced: { manufacturer?: string; category?: string } = {}) {
  const sp = new URLSearchParams();
  const values = {
    q: first(raw.q),
    manufacturer: forced.manufacturer ?? first(raw.manufacturer),
    category: forced.category ?? first(raw.category),
    page: first(raw.page),
  };
  for (const [k, v] of Object.entries(values)) if (v) sp.set(k, v);
  return bffGet<SearchResultVM>(`/bff/search?${sp}`, { revalidate: 60 });
}
