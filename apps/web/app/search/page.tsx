import type { Metadata } from 'next';
import { Listing } from '@/components/Listing';
import { first, type SearchParams } from '@/lib/bff';
import { fetchListing } from '@/lib/search';

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const q = first((await searchParams).q);
  return {
    title: q ? `Search results for “${q}” | Industrial Parts Co.` : 'All parts | Industrial Parts Co.',
    robots: { index: false, follow: true }, // keep thin search pages out of the index
  };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const result = await fetchListing(await searchParams);
  if (!result) return null;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{result.query.q ? 'Search results' : 'All parts'}</h1>
      <Listing result={result} basePath="/search" />
    </div>
  );
}
