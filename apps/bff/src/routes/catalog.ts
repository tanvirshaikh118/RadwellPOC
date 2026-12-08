import type { FastifyInstance, FastifyReply } from 'fastify';
import {
  SearchQuerySchema,
  productPath,
  type ManufacturerPageVM,
  type NavigationVM,
  type ProductPageVM,
  type SearchResultVM,
} from '@parts/contracts';
import type { Product } from '@parts/catalog-service/contract';
import type { Deps } from '../app.ts';
import { NotFoundError } from '../lib/errors.ts';
import { toCard, toCategoryTree, toFacet, toImages, toOffer } from '../mappers.ts';
import type { Price } from '../clients/pricing-client.ts';
import type { Availability } from '../clients/inventory-client.ts';

const MINUTE = 60_000;

/** Same limits the Catalog service enforces (manufacturer ≤ 60, part number 1–80). */
const isValidSlug = (s: string) => s.length > 0 && s.length <= 60;
const isValidPartNumber = (s: string) => s.length > 0 && s.length <= 80;

/**
 * Public, non-personalised responses: let the CDN cache them briefly and serve stale while revalidating.
 * When customer-specific (contract) pricing arrives, priced responses must switch to `private`.
 */
function publicCache(reply: FastifyReply, sMaxAge: number) {
  reply.header('cache-control', `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=${sMaxAge * 5}`);
}

/** Runs an optional enrichment; on failure logs it, records the degraded section, and returns a fallback. */
async function optional<T>(
  name: 'pricing' | 'inventory' | 'related',
  degraded: ProductPageVM['degraded'],
  log: FastifyInstance['log'],
  fn: () => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    log.warn({ err, section: name }, 'degraded response section');
    degraded.push(name);
    return fallback;
  }
}

export async function catalogRoutes(app: FastifyInstance, deps: Deps) {
  const { catalog, pricing, inventory, cache, currency, mediaBaseUrl } = deps;

  app.get('/bff/navigation', async (_req, reply): Promise<NavigationVM> => {
    const [categories, manufacturers] = await Promise.all([
      cache.getOrLoad('categories', 5 * MINUTE, () => catalog.listCategories()),
      cache.getOrLoad('manufacturers', 5 * MINUTE, () => catalog.listManufacturers()),
    ]);
    publicCache(reply, 300);
    return {
      categories: toCategoryTree(categories),
      featuredManufacturers: [...manufacturers]
        .sort((a, b) => b.productCount - a.productCount)
        .slice(0, 8)
        .map((m) => ({
          slug: m.slug,
          name: m.name,
          productCount: m.productCount,
          logoText: m.name.split(' ')[0]!.toUpperCase(),
        })),
    };
  });

  app.get('/bff/search', async (req, reply): Promise<SearchResultVM> => {
    const query = SearchQuerySchema.parse(req.query);
    const result = await catalog.searchProducts(query);

    const degraded: ProductPageVM['degraded'] = [];
    const prices = await optional('pricing', degraded, req.log,
      () => pricing.getPrices(result.items.flatMap((p) => p.skus.map((s) => s.sku)), currency), new Map<string, Price>());

    publicCache(reply, 60);
    return {
      query,
      items: result.items.map((p) => toCard(p, prices, mediaBaseUrl)),
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
      facets: {
        manufacturers: toFacet(result.facets.manufacturers, query.manufacturer),
        categories: toFacet(result.facets.categories, query.category),
      },
    };
  });

  // Wildcard: part numbers may contain '/', which arrives encoded as %2F.
  app.get<{ Params: { manufacturer: string; '*': string } }>(
    '/bff/pages/product/:manufacturer/*',
    async (req, reply): Promise<ProductPageVM> => {
      // Fastify has already URL-decoded both params (including the wildcard); decoding again
      // would corrupt part numbers containing '%' or throw URIError.
      const manufacturer = req.params.manufacturer;
      const partNumber = req.params['*'];
      // Values outside the catalog's limits cannot exist: answer 404 rather than relaying a 400 as an outage.
      if (!isValidSlug(manufacturer) || !isValidPartNumber(partNumber)) throw new NotFoundError('invalid product key');

      const product: Product = await cache.getOrLoad(`product:${manufacturer}:${partNumber}`, MINUTE, () =>
        catalog.getProduct(manufacturer, partNumber),
      );

      const skus = product.skus.map((s) => s.sku);
      const degraded: ProductPageVM['degraded'] = [];
      const [prices, stock, related] = await Promise.all([
        optional('pricing', degraded, req.log, () => pricing.getPrices(skus, currency), new Map<string, Price>()),
        optional('inventory', degraded, req.log, () => inventory.getAvailability(skus), new Map<string, Availability>()),
        optional('related', degraded, req.log, () => catalog.getRelated(product.id, 4), [] as Product[]),
      ]);

      // Related cards are shown without prices for now (avoids a second pricing call on the hot path).
      const canonicalPath = productPath(product.manufacturer.slug, product.partNumber);
      publicCache(reply, degraded.length ? 10 : 60);
      return {
        partNumber: product.partNumber,
        title: product.title,
        description: product.description,
        manufacturer: product.manufacturer,
        category: product.category,
        breadcrumbs: [
          { label: 'Home', url: '/' },
          ...product.categoryPath.map((c) => ({ label: c.name, url: `/c/${c.slug}` })),
          { label: product.partNumber, url: canonicalPath },
        ],
        images: toImages(product, mediaBaseUrl),
        datasheetUrl: product.datasheetUrl,
        specifications: product.specifications,
        offers: product.skus.map((s) => toOffer(s, prices.get(s.sku), stock.get(s.sku))),
        related: related.map((r) => toCard(r, new Map(), mediaBaseUrl)),
        seo: {
          title: `${product.partNumber} | ${product.manufacturer.name} ${product.title}`,
          description: `${product.manufacturer.name} ${product.partNumber}: ${product.title}. Available new, surplus and refurbished with warranty.`.slice(0, 160),
          canonicalPath,
        },
        degraded,
      };
    },
  );

  app.get<{ Params: { slug: string } }>('/bff/manufacturers/:slug', async (req, reply): Promise<ManufacturerPageVM> => {
    const slug = req.params.slug;
    if (!isValidSlug(slug)) throw new NotFoundError('invalid manufacturer slug');
    const [m, facets] = await Promise.all([
      catalog.getManufacturer(slug),
      catalog.searchProducts({ manufacturer: slug, page: 1, pageSize: 1 }),
    ]);
    publicCache(reply, 300);
    return {
      slug: m.slug,
      name: m.name,
      description: m.description,
      productCount: m.productCount,
      categories: toFacet(facets.facets.categories, undefined),
    };
  });
}
