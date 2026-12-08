import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CatalogRepository } from './repository.ts';

const SearchQuery = z.object({
  q: z.string().trim().max(100).optional(),
  manufacturer: z.string().max(60).optional(),
  category: z.string().max(60).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});

const LookupQuery = z.object({
  manufacturer: z.string().min(1).max(60),
  partNumber: z.string().min(1).max(80),
});

const RelatedQuery = z.object({ limit: z.coerce.number().int().min(1).max(20).default(4) });

const notFound = (message: string) => ({ error: { code: 'NOT_FOUND', message } });

export function buildApp(
  repo: CatalogRepository,
  opts: { logLevel?: string; mediaDir?: string | undefined } = {},
): FastifyInstance {
  const app = Fastify({ logger: { level: opts.logLevel ?? 'info' } });

  // Dev media origin (stand-in for object storage + CDN).
  if (opts.mediaDir) {
    app.register(fastifyStatic, {
      root: opts.mediaDir,
      prefix: '/media/',
      index: false,
      list: false,
      setHeaders(res) {
        res.header('cache-control', 'public, max-age=86400');
        // SVG can carry script: never let a media file execute or load anything.
        res.header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
        res.header('x-content-type-options', 'nosniff');
      },
    });
  }

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof z.ZodError) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: z.prettifyError(err) } });
    }
    // Fastify's own client errors (bad URL, unsupported content-type, …) keep their 4xx status.
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) {
      const code = status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST';
      return reply.status(status).send({ error: { code, message: (err as Error).message } });
    }
    req.log.error(err);
    return reply.status(500).send({ error: { code: 'INTERNAL', message: 'Internal error' } });
  });

  app.get('/health', async () => ({ status: 'ok' }));

  app.get('/v1/manufacturers', async () => ({ items: await repo.listManufacturers() }));

  app.get<{ Params: { slug: string } }>('/v1/manufacturers/:slug', async (req, reply) => {
    const m = await repo.getManufacturer(req.params.slug);
    return m ?? reply.status(404).send(notFound(`Manufacturer '${req.params.slug}' not found`));
  });

  app.get('/v1/categories', async () => ({ items: await repo.listCategories() }));

  app.get('/v1/products', async (req) => repo.searchProducts(SearchQuery.parse(req.query)));

  // Part numbers may contain '/', so they travel in the query string, not the path.
  app.get('/v1/products/lookup', async (req, reply) => {
    const { manufacturer, partNumber } = LookupQuery.parse(req.query);
    const product = await repo.getProductByPartNumber(manufacturer, partNumber);
    return product ?? reply.status(404).send(notFound(`Product ${manufacturer}/${partNumber} not found`));
  });

  app.get<{ Params: { id: string } }>('/v1/products/:id/related', async (req) => {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const { limit } = RelatedQuery.parse(req.query);
    return { items: await repo.getRelatedProducts(id, limit) };
  });

  return app;
}
