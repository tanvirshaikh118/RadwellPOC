import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ApiError } from '@parts/contracts';
import type { CatalogClient } from './clients/catalog-client.ts';
import type { InventoryClient } from './clients/inventory-client.ts';
import type { PricingClient } from './clients/pricing-client.ts';
import { TtlCache } from './lib/cache.ts';
import { BadRequestError, NotFoundError, UpstreamError } from './lib/errors.ts';
import { catalogRoutes } from './routes/catalog.ts';

export interface Deps {
  catalog: CatalogClient;
  pricing: PricingClient;
  inventory: InventoryClient;
  cache: TtlCache;
  currency: string;
  mediaBaseUrl: string;
}

const apiError = (code: ApiError['error']['code'], message: string): ApiError => ({ error: { code, message } });

export function buildApp(deps: Deps, opts: { logLevel?: string } = {}): FastifyInstance {
  const app = Fastify({
    logger: { level: opts.logLevel ?? 'info' },
    // Propagate a request id from the edge (CDN / Next.js) so logs correlate across hops.
    requestIdHeader: 'x-request-id',
    genReqId: () => crypto.randomUUID(),
  });

  app.addHook('onSend', async (req, reply) => {
    reply.header('x-request-id', req.id);
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof z.ZodError) return reply.status(400).send(apiError('BAD_REQUEST', z.prettifyError(err)));
    if (err instanceof NotFoundError) return reply.status(404).send(apiError('NOT_FOUND', 'Not found'));
    if (err instanceof BadRequestError) return reply.status(400).send(apiError('BAD_REQUEST', 'Invalid request'));
    // Fastify's own client errors (bad URL, unsupported content-type, …) keep their 4xx status.
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) {
      return reply.status(status).send(apiError(status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST', 'Invalid request'));
    }
    if (err instanceof UpstreamError) {
      req.log.error({ err }, 'upstream failure');
      return reply.status(502).send(apiError('UPSTREAM_UNAVAILABLE', 'A required service is unavailable'));
    }
    req.log.error({ err }, 'unhandled error');
    return reply.status(500).send(apiError('INTERNAL', 'Internal error'));
  });

  app.setNotFoundHandler((_req, reply) => reply.status(404).send(apiError('NOT_FOUND', 'Route not found')));

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(async (scope) => catalogRoutes(scope, deps));

  return app;
}
