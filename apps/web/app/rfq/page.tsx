import Link from 'next/link';
import { first, type SearchParams } from '@/lib/bff';

export const metadata = { title: 'Request a quote | Industrial Parts Co.', robots: { index: false } };

/** Placeholder: the RFQ flow (Quote service + form + background sync) is built in Phase 4. */
export default async function RfqPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const partNumber = first(sp.partNumber);
  return (
    <div className="mx-auto max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-8 text-center">
      <h1 className="text-2xl font-bold">Request a quote</h1>
      {partNumber && <p>Part: <span className="font-mono font-semibold">{partNumber}</span>{first(sp.condition) && <> · {first(sp.condition)}</>}</p>}
      <p className="text-slate-600">The quote request form is coming soon.</p>
      <Link href="/" className="inline-block text-brand-600 hover:underline">Back to catalog</Link>
    </div>
  );
}
