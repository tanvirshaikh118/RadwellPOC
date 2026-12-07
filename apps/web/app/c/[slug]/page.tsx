import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { CategoryNode, NavigationVM } from '@parts/contracts';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Listing } from '@/components/Listing';
import { bffGet, type SearchParams } from '@/lib/bff';
import { fetchListing } from '@/lib/search';

type Props = { params: Promise<{ slug: string }>; searchParams: SearchParams };

/** Returns the path root → category, or null. */
async function findCategory(slug: string): Promise<CategoryNode[] | null> {
  const nav = await bffGet<NavigationVM>('/bff/navigation', { revalidate: 300 });
  const walk = (nodes: CategoryNode[], trail: CategoryNode[]): CategoryNode[] | null => {
    for (const n of nodes) {
      if (n.slug === slug) return [...trail, n];
      const found = walk(n.children, [...trail, n]);
      if (found) return found;
    }
    return null;
  };
  return nav ? walk(nav.categories, []) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = await findCategory((await params).slug);
  const cat = path?.at(-1);
  return cat
    ? { title: `${cat.name} | Industrial Parts Co.`, description: `Shop ${cat.productCount} ${cat.name.toLowerCase()} — new, surplus and refurbished.`, alternates: { canonical: `/c/${cat.slug}` } }
    : {};
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const [path, result] = await Promise.all([findCategory(slug), fetchListing(await searchParams, { category: slug })]);
  if (!path || !result) notFound();
  const cat = path.at(-1)!;

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Home', url: '/' }, ...path.map((c) => ({ label: c.name, url: `/c/${c.slug}` }))]} />
      <h1 className="text-2xl font-bold">{cat.name}</h1>
      {cat.children.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {cat.children.map((c) => (
            <li key={c.slug}>
              <a href={`/c/${c.slug}`} className="inline-block rounded-full border border-slate-300 bg-white px-3 py-1 text-sm hover:border-brand-600">
                {c.name} <span className="text-slate-400">{c.productCount}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <Listing result={result} basePath={`/c/${slug}`} fixed={{ category: true }} />
    </div>
  );
}
