import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ManufacturerPageVM } from '@parts/contracts';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Listing } from '@/components/Listing';
import { bffGet, type SearchParams } from '@/lib/bff';
import { fetchListing } from '@/lib/search';

type Props = { params: Promise<{ slug: string }>; searchParams: SearchParams };

const getManufacturer = (slug: string) =>
  bffGet<ManufacturerPageVM>(`/bff/manufacturers/${encodeURIComponent(slug)}`, { revalidate: 300 });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await getManufacturer((await params).slug);
  return m ? { title: `${m.name} Parts | Industrial Parts Co.`, description: m.description, alternates: { canonical: `/manufacturers/${m.slug}` } } : {};
}

export default async function ManufacturerPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const [m, result] = await Promise.all([getManufacturer(slug), fetchListing(await searchParams, { manufacturer: slug })]);
  if (!m || !result) notFound();

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Home', url: '/' }, { label: m.name, url: `/manufacturers/${m.slug}` }]} />
      <header className="rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-bold">{m.name}</h1>
        <p className="mt-1 max-w-3xl text-slate-600">{m.description}</p>
        <p className="mt-2 text-sm text-slate-500">{m.productCount} parts in catalog</p>
      </header>
      <Listing result={result} basePath={`/manufacturers/${slug}`} fixed={{ manufacturer: true }} />
    </div>
  );
}
