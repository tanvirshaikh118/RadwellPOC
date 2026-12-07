import Link from 'next/link';
import { SearchBox } from '@/components/SearchBox';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl space-y-4 py-12 text-center">
      <h1 className="text-2xl font-bold">We couldn’t find that page</h1>
      <p className="text-slate-600">Try searching by part number, or request a quote and we’ll source it for you.</p>
      <SearchBox />
      <Link href="/rfq" className="inline-block text-brand-600 hover:underline">Request a quote</Link>
    </div>
  );
}
