import Link from 'next/link';
import type { FacetValue, SearchResultVM } from '@parts/contracts';
import { ProductCard } from './ProductCard';

type Params = { q?: string | undefined; manufacturer?: string | undefined; category?: string | undefined; page?: number };

/**
 * Search results / category / brand listing. `fixed` dimensions come from the route
 * (e.g. /c/[slug] fixes category) and are not offered as removable filters.
 */
export function Listing({
  result,
  basePath,
  fixed = {},
}: {
  result: SearchResultVM;
  basePath: string;
  fixed?: { manufacturer?: boolean; category?: boolean };
}) {
  const current: Params = {
    q: result.query.q,
    manufacturer: fixed.manufacturer ? undefined : result.query.manufacturer,
    category: fixed.category ? undefined : result.query.category,
  };

  const href = (overrides: Partial<Params>) => {
    const merged = { ...current, page: undefined, ...overrides };
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== '' && !(k === 'page' && v === 1)) sp.set(k, String(v));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const activeFilters = [
    current.manufacturer && { label: result.facets.manufacturers.find((f) => f.selected)?.label ?? current.manufacturer, href: href({ manufacturer: undefined }) },
    current.category && { label: result.facets.categories.find((f) => f.selected)?.label ?? current.category, href: href({ category: undefined }) },
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside className="space-y-6" aria-label="Filters">
        {!fixed.manufacturer && (
          <FacetGroup title="Manufacturer" values={result.facets.manufacturers} link={(v) => href({ manufacturer: v.selected ? undefined : v.value })} />
        )}
        {!fixed.category && (
          <FacetGroup title="Category" values={result.facets.categories} link={(v) => href({ category: v.selected ? undefined : v.value })} />
        )}
      </aside>

      <section aria-label="Results" className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <p>
            <strong className="text-slate-900">{result.total.toLocaleString()}</strong> {result.total === 1 ? 'part' : 'parts'}
            {result.query.q && <> for “<strong className="text-slate-900">{result.query.q}</strong>”</>}
          </p>
          {activeFilters.map((f) => (
            <Link key={f.href} href={f.href} className="rounded-full bg-brand-50 px-3 py-1 text-brand-700 hover:bg-brand-100">
              {f.label} <span aria-label="remove filter">×</span>
            </Link>
          ))}
        </div>

        {result.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-lg font-semibold">No parts found</p>
            <p className="mt-1 text-slate-600">Check the part number, or request a quote and our team will source it for you.</p>
            <Link href={`/rfq${result.query.q ? `?partNumber=${encodeURIComponent(result.query.q)}` : ''}`} className="mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700">
              Request a quote
            </Link>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {result.items.map((p) => (
              <li key={p.url} className="flex"><ProductCard product={p} /></li>
            ))}
          </ul>
        )}

        {result.totalPages > 1 && (
          <nav aria-label="Pagination" className="flex items-center justify-center gap-2 pt-4">
            {result.page > 1 && <PageLink href={href({ page: result.page - 1 })}>← Previous</PageLink>}
            <span className="px-3 text-sm text-slate-600">Page {result.page} of {result.totalPages}</span>
            {result.page < result.totalPages && <PageLink href={href({ page: result.page + 1 })}>Next →</PageLink>}
          </nav>
        )}
      </section>
    </div>
  );
}

function FacetGroup({ title, values, link }: { title: string; values: FacetValue[]; link: (v: FacetValue) => string }) {
  if (values.length === 0) return null;
  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      <ul className="space-y-1">
        {values.map((v) => (
          <li key={v.value}>
            <Link
              href={link(v)}
              aria-current={v.selected ? 'true' : undefined}
              className={`flex justify-between rounded px-2 py-1 text-sm hover:bg-white ${v.selected ? 'bg-white font-semibold text-brand-700 ring-1 ring-brand-100' : 'text-slate-700'}`}
            >
              <span>{v.label}</span>
              <span className="text-slate-400">{v.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PageLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:border-brand-600">
      {children}
    </Link>
  );
}
