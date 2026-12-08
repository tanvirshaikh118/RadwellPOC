import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import type { NavigationVM, ProductPageVM, SearchResultVM } from '@parts/contracts';
// Integration: run the real catalog service in-process.
import { buildApp as buildCatalog } from '../../../services/catalog-service/src/app.ts';
import { openDatabase } from '../../../services/catalog-service/src/db.ts';
import { SqliteCatalogRepository } from '../../../services/catalog-service/src/repository.ts';
import { seedCatalog } from '../../../services/catalog-service/src/seed.ts';
import { buildApp, type Deps } from '../src/app.ts';
import { HttpCatalogClient } from '../src/clients/catalog-client.ts';
import { NullInventoryClient } from '../src/clients/inventory-client.ts';
import { NullPricingClient, type PricingClient } from '../src/clients/pricing-client.ts';
import { TtlCache } from '../src/lib/cache.ts';

describe('BFF catalog routes', () => {
  let catalogSvc: FastifyInstance;
  let catalogUrl: string;

  before(async () => {
    const db = openDatabase(':memory:');
    seedCatalog(db);
    catalogSvc = buildCatalog(new SqliteCatalogRepository(db), { logLevel: 'silent' });
    catalogUrl = await catalogSvc.listen({ port: 0, host: '127.0.0.1' });
  });
  after(() => catalogSvc.close());

  const bff = (overrides: Partial<Deps> = {}) =>
    buildApp(
      {
        catalog: new HttpCatalogClient(catalogUrl),
        pricing: new NullPricingClient(),
        inventory: new NullInventoryClient(),
        cache: new TtlCache(),
        currency: 'USD',
        mediaBaseUrl: 'https://cdn.example.test/media/',
        ...overrides,
      },
      { logLevel: 'silent' },
    );

  it('builds the navigation tree with rolled-up counts', async () => {
    const res = await bff().inject('/bff/navigation');
    const nav = res.json<NavigationVM>();
    const drives = nav.categories.find((c) => c.slug === 'drives-motion')!;
    assert.equal(drives.children.length, 3);
    assert.equal(drives.productCount, drives.children.reduce((s, c) => s + c.productCount, 0));
    assert.match(res.headers['cache-control'] as string, /s-maxage=300/);
  });

  it('returns a search view model with facets and pagination', async () => {
    const res = await bff().inject('/bff/search?q=contactor&pageSize=2');
    const body = res.json<SearchResultVM>();
    assert.equal(res.statusCode, 200);
    assert.equal(body.items.length, 2);
    assert.equal(body.totalPages, Math.ceil(body.total / 2));
    assert.match(body.items[0]!.url, /^\/p\/corvane\//);
    assert.ok(body.facets.manufacturers.length > 0);
  });

  it('returns a product page; with no pricing service, offers become quote requests', async () => {
    const res = await bff().inject('/bff/pages/product/kinetica/KD-A010-4');
    const page = res.json<ProductPageVM>();
    assert.equal(res.statusCode, 200);
    assert.equal(page.partNumber, 'KD-A010-4');
    assert.equal(page.breadcrumbs.at(1)?.url, '/c/drives-motion');
    assert.ok(page.offers.length > 0 && page.offers.every((o) => o.action === 'REQUEST_QUOTE'));
    assert.equal(page.related.length, 4);
    assert.deepEqual(page.degraded, []);
  });

  it('resolves image paths against the media base URL', async () => {
    const page = (await bff().inject('/bff/pages/product/kinetica/KD-A010-4')).json<ProductPageVM>();
    assert.equal(page.images.length, 2);
    assert.equal(page.images[0]!.url, 'https://cdn.example.test/media/products/kinetica/kda0104-front.svg');
    assert.match(page.images[1]!.alt, /nameplate/);
    const search = (await bff().inject('/bff/search?q=KD-A010-4')).json<SearchResultVM>();
    assert.equal(search.items[0]!.image?.url, page.images[0]!.url);
  });

  it('uses prices when available', async () => {
    const pricing: PricingClient = {
      getPrices: async (skus) => new Map(skus.map((s) => [s, { amount: 1234.5, currency: 'USD' }])),
    };
    const page = (await bff({ pricing }).inject('/bff/pages/product/kinetica/KD-A010-4')).json<ProductPageVM>();
    assert.equal(page.offers[0]!.price?.formatted, '$1,234.50');
  });

  it('degrades gracefully when pricing fails', async () => {
    const pricing: PricingClient = { getPrices: async () => { throw new Error('pricing down'); } };
    const res = await bff({ pricing }).inject('/bff/pages/product/kinetica/KD-A010-4');
    const page = res.json<ProductPageVM>();
    assert.equal(res.statusCode, 200);
    assert.deepEqual(page.degraded, ['pricing']);
    assert.ok(page.offers.every((o) => o.action === 'REQUEST_QUOTE'));
    assert.match(res.headers['cache-control'] as string, /s-maxage=10/);
  });

  it('maps unknown products to 404 and an unreachable catalog to 502', async () => {
    assert.equal((await bff().inject('/bff/pages/product/kinetica/NOPE-1')).statusCode, 404);
    const down = bff({ catalog: new HttpCatalogClient('http://127.0.0.1:9') });
    const res = await down.inject('/bff/search');
    assert.equal(res.statusCode, 502);
    assert.equal(res.json().error.code, 'UPSTREAM_UNAVAILABLE');
  });

  it('decodes part numbers exactly once', async () => {
    // Fastify already decodes the wildcard; a second decode would turn %25 into a URIError (500).
    assert.equal((await bff().inject('/bff/pages/product/kinetica/50%25-X')).statusCode, 404);
    // An encoded-but-valid part number still resolves.
    const res = await bff().inject('/bff/pages/product/kinetica/KD%2DA010%2D4');
    assert.equal(res.statusCode, 200);
    assert.equal(res.json<ProductPageVM>().partNumber, 'KD-A010-4');
  });

  it('answers 404 (not 502) for keys longer than the catalog allows', async () => {
    assert.equal((await bff().inject(`/bff/pages/product/voltrex/${'X'.repeat(81)}`)).statusCode, 404);
    assert.equal((await bff().inject(`/bff/pages/product/${'m'.repeat(61)}/VX-IB16`)).statusCode, 404);
    assert.equal((await bff().inject(`/bff/manufacturers/${'m'.repeat(61)}`)).statusCode, 404);
  });

  it('maps a downstream 400 to 400 without retrying or tripping the breaker', async () => {
    let calls = 0;
    const fetch400 = (async () => {
      calls++;
      return new Response(JSON.stringify({ error: { code: 'BAD_REQUEST' } }), { status: 400 });
    }) as typeof fetch;
    const app = bff({ catalog: new HttpCatalogClient('http://catalog.test', fetch400) });
    for (let i = 0; i < 6; i++) {
      const res = await app.inject('/bff/search');
      assert.equal(res.statusCode, 400);
      assert.equal(res.json().error.code, 'BAD_REQUEST');
    }
    assert.equal(calls, 6); // one call per request (no retry) and the breaker never opened
  });

  it('keeps Fastify client errors as 4xx instead of 500', async () => {
    // A malformed JSON body makes Fastify raise FST_ERR_CTP_INVALID_JSON (400) into the error handler.
    const app = bff();
    app.post('/probe', async () => ({ ok: true }));
    const res = await app.inject({ method: 'POST', url: '/probe', headers: { 'content-type': 'application/json' }, payload: '{not json' });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'BAD_REQUEST');
  });

  it('rejects invalid query params', async () => {
    assert.equal((await bff().inject('/bff/search?page=-1')).statusCode, 400);
  });
});
