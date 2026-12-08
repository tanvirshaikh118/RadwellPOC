import Link from 'next/link';
import type { NavigationVM } from '@parts/contracts';
import { SearchBox } from '@/components/SearchBox';
import { bffGet } from '@/lib/bff';

export default async function HomePage() {
  // The hero and search box must render even if navigation (catalog) is unavailable.
  const nav = await bffGet<NavigationVM>('/bff/navigation', { revalidate: 300 }).catch(() => null);

  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-gradient-to-br from-brand-700 to-brand-900 px-6 py-12 text-white md:px-12">
        <h1 className="max-w-2xl text-3xl font-extrabold tracking-tight md:text-4xl">
          Industrial automation parts — new, surplus and refurbished.
        </h1>
        <p className="mt-3 max-w-2xl text-brand-100">
          Search by part number across PLCs, drives, motion, sensors and power distribution. Every part backed by warranty.
        </p>
        <div className="mt-6 max-w-2xl"><SearchBox large /></div>
      </section>

      {nav && (
        <>
          <section aria-labelledby="cat-heading">
            <h2 id="cat-heading" className="mb-4 text-xl font-bold">Shop by category</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {nav.categories.map((c) => (
                <div key={c.slug} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="font-semibold">
                    <Link href={`/c/${c.slug}`} className="hover:text-brand-600">{c.name}</Link>
                    <span className="ml-2 text-sm font-normal text-slate-400">{c.productCount}</span>
                  </h3>
                  <ul className="mt-3 space-y-1 text-sm">
                    {c.children.map((child) => (
                      <li key={child.slug}>
                        <Link href={`/c/${child.slug}`} className="text-slate-600 hover:text-brand-600 hover:underline">{child.name}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="mfr-heading">
            <h2 id="mfr-heading" className="mb-4 text-xl font-bold">Shop by manufacturer</h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {nav.featuredManufacturers.map((m) => (
                <li key={m.slug}>
                  <Link href={`/manufacturers/${m.slug}`} className="flex h-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm hover:border-brand-600">
                    <span className="text-lg font-black tracking-widest text-brand-700">{m.logoText}</span>
                    <span className="mt-1 text-xs text-slate-500">{m.productCount} parts</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
