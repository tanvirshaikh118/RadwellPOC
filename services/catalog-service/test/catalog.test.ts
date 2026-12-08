import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { openDatabase } from '../src/db.ts';
import { SqliteCatalogRepository, toFtsQuery } from '../src/repository.ts';
import { autoSeedIfEmpty, seedCatalog } from '../src/seed.ts';
import { productIllustration } from '../src/media/illustrations.ts';
import type { Product, ProductSearchResult } from '../src/contract.ts';

describe('catalog service', () => {
  let app: FastifyInstance;

  before(async () => {
    const db = openDatabase(':memory:');
    seedCatalog(db);
    app = buildApp(new SqliteCatalogRepository(db), { logLevel: 'silent' });
    await app.ready();
  });
  after(() => app.close());

  const get = async <T>(url: string) => {
    const res = await app.inject({ method: 'GET', url });
    return { status: res.statusCode, body: res.json() as T };
  };

  it('lists manufacturers with product counts', async () => {
    const { body } = await get<{ items: { slug: string; productCount: number }[] }>('/v1/manufacturers');
    assert.ok(body.items.length >= 6);
    assert.ok(body.items.every((m) => m.productCount > 0));
  });

  it('paginates the full catalog', async () => {
    const { body } = await get<ProductSearchResult>('/v1/products?pageSize=10&page=2');
    assert.equal(body.items.length, 10);
    assert.equal(body.page, 2);
    assert.ok(body.total > 50);
  });

  it('finds a part number regardless of punctuation and ranks the exact match first', async () => {
    const { body } = await get<ProductSearchResult>('/v1/products?q=kda005-4');
    assert.equal(body.items[0]?.partNumber, 'KD-A005-4');
  });

  it('full-text searches titles', async () => {
    const { body } = await get<ProductSearchResult>('/v1/products?q=servo%20motor');
    assert.ok(body.total > 0);
    assert.ok(body.items.every((p) => /servo/i.test(p.title)));
  });

  it('filters by a parent category, including its subcategories', async () => {
    const { body } = await get<ProductSearchResult>('/v1/products?category=drives-motion&pageSize=100');
    const leafs = new Set(body.items.map((p) => p.category.slug));
    assert.deepEqual([...leafs].sort(), ['servo-drives', 'servo-motors', 'variable-frequency-drives']);
  });

  it('computes manufacturer facets ignoring the manufacturer filter', async () => {
    const { body } = await get<ProductSearchResult>('/v1/products?category=plc-processors&manufacturer=ardent');
    assert.ok(body.items.every((p) => p.manufacturer.slug === 'ardent'));
    const slugs = body.facets.manufacturers.map((f) => f.slug).sort();
    assert.deepEqual(slugs, ['ardent', 'voltrex']);
  });

  it('looks up a product by manufacturer and part number', async () => {
    const { status, body } = await get<Product>('/v1/products/lookup?manufacturer=voltrex&partNumber=VX-IB16');
    assert.equal(status, 200);
    assert.equal(body.title, 'VX5000 Digital Input Module, 16 Point, 24 VDC');
    assert.deepEqual(body.categoryPath.map((c) => c.slug), ['automation-controls', 'io-modules']);
    assert.ok(body.skus.length >= 1);
    assert.deepEqual(body.images.map((i) => i.path), [
      'products/voltrex/vxib16-front.svg',
      'products/voltrex/vxib16-nameplate.svg',
    ]);
  });

  it('serves generated media files with safe headers', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-media-'));
    const db = openDatabase(':memory:');
    seedCatalog(db, { mediaDir: dir });
    const media = buildApp(new SqliteCatalogRepository(db), { logLevel: 'silent', mediaDir: dir });
    try {
      const ok = await media.inject('/media/products/voltrex/vxib16-front.svg');
      assert.equal(ok.statusCode, 200);
      assert.match(ok.headers['content-type'] as string, /image\/svg\+xml/);
      assert.match(ok.headers['content-security-policy'] as string, /default-src 'none'/);
      assert.match(ok.body, /VX-IB16/);
      assert.equal((await media.inject('/media/../package.json')).statusCode, 404);
    } finally {
      await media.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('escapes text inside generated SVGs', () => {
    const out = productIllustration({ category: 'encoders', manufacturerName: 'A&B <x>', partNumber: '"><script>', title: 't', specs: [], brandColor: '#000' });
    assert.ok(!out.includes('<script>') && out.includes('&lt;script&gt;') && out.includes('A&amp;B'));
  });

  it('returns 404 for unknown parts and 400 for bad input', async () => {
    assert.equal((await get('/v1/products/lookup?manufacturer=voltrex&partNumber=NOPE')).status, 404);
    assert.equal((await get('/v1/products?page=0')).status, 400);
  });

  it('returns related products from the same category', async () => {
    const { body: p } = await get<Product>('/v1/products/lookup?manufacturer=voltrex&partNumber=VX-IB16');
    const { body } = await get<{ items: Product[] }>(`/v1/products/${p.id}/related?limit=3`);
    assert.equal(body.items.length, 3);
    assert.ok(body.items.every((r) => r.category.slug === 'io-modules' && r.id !== p.id));
  });

  it('keeps Fastify client errors as 4xx instead of 500', async () => {
    // A malformed JSON body makes Fastify raise FST_ERR_CTP_INVALID_JSON (400) into the error handler.
    const db = openDatabase(':memory:');
    const probe = buildApp(new SqliteCatalogRepository(db), { logLevel: 'silent' });
    probe.post('/probe', async () => ({ ok: true }));
    try {
      const res = await probe.inject({ method: 'POST', url: '/probe', headers: { 'content-type': 'application/json' }, payload: '{not json' });
      assert.equal(res.statusCode, 400);
      assert.equal(res.json().error.code, 'BAD_REQUEST');
    } finally {
      await probe.close();
    }
  });

  it('auto-seed never touches a non-empty database, even when media is missing', () => {
    const db = openDatabase(':memory:');
    seedCatalog(db);
    db.exec("UPDATE products SET title = 'Edited by a merchandiser' WHERE part_number = 'VX-IB16'");
    const result = autoSeedIfEmpty(db, { mediaDir: path.join(os.tmpdir(), 'does-not-exist-' + Date.now()) });
    assert.equal(result, null);
    const row = db.prepare("SELECT title FROM products WHERE part_number = 'VX-IB16'").get() as { title: string };
    assert.equal(row.title, 'Edited by a merchandiser');
  });

  it('auto-seed seeds an empty database', () => {
    const db = openDatabase(':memory:');
    assert.ok(autoSeedIfEmpty(db)!.products > 50);
  });

  it('sanitizes FTS queries', () => {
    assert.equal(toFtsQuery('servo "480v" OR*'), '"servo"* "480v"* "or"*');
    assert.equal(toFtsQuery('---'), '');
  });
});
