import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import type { ProductPageVM } from '@parts/contracts';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { OfferSelector } from '@/components/OfferSelector';
import { ProductGallery } from '@/components/ProductGallery';
import { ProductCard } from '@/components/ProductCard';
import { bffGet } from '@/lib/bff';

const SITE_URL = process.env.SITE_URL ?? 'http://localhost:3000';

type Props = { params: Promise<{ manufacturer: string; partNumber: string }> };

function safeDecode(s: string) {
  try { return decodeURIComponent(s); } catch { return s; }
}

/** Called by both generateMetadata and the page; Next de-duplicates the fetch within one request. */
async function getProduct(params: Props['params']) {
  const { manufacturer, partNumber } = await params;
  const pn = safeDecode(partNumber);
  return bffGet<ProductPageVM>(
    `/bff/pages/product/${encodeURIComponent(manufacturer)}/${encodeURIComponent(pn)}`,
    { revalidate: 60, tags: [`product:${manufacturer}:${pn}`] },
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct(params);
  if (!p) return { title: 'Part not found | Industrial Parts Co.' };
  return {
    title: p.seo.title,
    description: p.seo.description,
    alternates: { canonical: p.seo.canonicalPath },
    openGraph: {
      title: p.seo.title,
      description: p.seo.description,
      type: 'website',
      ...(p.images[0] && { images: [{ url: p.images[0].url, alt: p.images[0].alt }] }),
    },
  };
}

function productJsonLd(p: ProductPageVM) {
  const priced = p.offers.filter((o) => o.price);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${p.manufacturer.name} ${p.partNumber}`,
    description: p.description,
    mpn: p.partNumber,
    sku: p.offers[0]?.sku,
    brand: { '@type': 'Brand', name: p.manufacturer.name },
    category: p.category.name,
    // Google requires absolute image URLs in structured data.
    ...(p.images.length > 0 && { image: p.images.map((i) => new URL(i.url, SITE_URL).toString()) }),
    ...(priced.length > 0 && {
      offers: priced.map((o) => ({
        '@type': 'Offer',
        sku: o.sku,
        price: o.price!.amount,
        priceCurrency: o.price!.currency,
        itemCondition: o.condition === 'REFURBISHED' ? 'https://schema.org/RefurbishedCondition' : 'https://schema.org/NewCondition',
        availability: o.availability.status === 'OUT_OF_STOCK' ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
      })),
    }),
  };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProduct(params);
  if (!p) notFound();

  // Variants like /p/kinetica/kda0104 resolve via the normalized lookup; send them to the canonical URL.
  const { manufacturer, partNumber } = await params;
  if (manufacturer !== p.manufacturer.slug || safeDecode(partNumber) !== p.partNumber) {
    permanentRedirect(p.seo.canonicalPath);
  }

  return (
    <div className="space-y-10">
      <script
        type="application/ld+json"
        // Escape '<' so catalog text can never close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(p)).replace(/</g, '\\u003c') }}
      />
      <Breadcrumbs items={p.breadcrumbs} />

      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr_360px]">
        <ProductGallery images={p.images} partNumber={p.partNumber} />

        <div className="space-y-4">
          <Link href={`/manufacturers/${p.manufacturer.slug}`} className="text-sm font-semibold uppercase tracking-wide text-brand-600 hover:underline">
            {p.manufacturer.name}
          </Link>
          <h1 className="font-mono text-3xl font-extrabold text-slate-900">{p.partNumber}</h1>
          <p className="text-lg text-slate-700">{p.title}</p>
          <p className="text-slate-600">{p.description}</p>
          {p.degraded.includes('pricing') && (
            <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Live pricing is temporarily unavailable. Request a quote and we’ll respond quickly.
            </p>
          )}
          {p.datasheetUrl && (
            <a href={p.datasheetUrl} className="inline-block text-sm font-medium text-brand-600 hover:underline">Download datasheet (PDF)</a>
          )}
        </div>

        <OfferSelector offers={p.offers} manufacturer={p.manufacturer.slug} partNumber={p.partNumber} />
      </div>

      <section aria-labelledby="specs-heading" className="max-w-3xl">
        <h2 id="specs-heading" className="mb-3 text-xl font-bold">Specifications</h2>
        <table className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
          <tbody>
            <tr className="border-b border-slate-100"><th scope="row" className="w-1/3 bg-slate-50 px-4 py-2 text-left font-medium text-slate-600">Manufacturer</th><td className="px-4 py-2">{p.manufacturer.name}</td></tr>
            <tr className="border-b border-slate-100"><th scope="row" className="bg-slate-50 px-4 py-2 text-left font-medium text-slate-600">Part Number</th><td className="px-4 py-2 font-mono">{p.partNumber}</td></tr>
            <tr className="border-b border-slate-100"><th scope="row" className="bg-slate-50 px-4 py-2 text-left font-medium text-slate-600">Category</th><td className="px-4 py-2">{p.category.name}</td></tr>
            {p.specifications.map((s) => (
              <tr key={s.name} className="border-b border-slate-100 last:border-0">
                <th scope="row" className="bg-slate-50 px-4 py-2 text-left font-medium text-slate-600">{s.name}</th>
                <td className="px-4 py-2">{s.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {p.related.length > 0 && (
        <section aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-4 text-xl font-bold">Related parts</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {p.related.map((r) => <li key={r.url} className="flex"><ProductCard product={r} /></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
