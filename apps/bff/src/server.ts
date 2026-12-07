import { buildApp } from './app.ts';
import { HttpCatalogClient } from './clients/catalog-client.ts';
import { NullInventoryClient } from './clients/inventory-client.ts';
import { NullPricingClient } from './clients/pricing-client.ts';
import { config } from './config.ts';
import { TtlCache } from './lib/cache.ts';

const app = buildApp(
  {
    catalog: new HttpCatalogClient(config.catalogUrl),
    pricing: new NullPricingClient(),
    inventory: new NullInventoryClient(),
    cache: new TtlCache(),
    currency: config.defaultCurrency,
    mediaBaseUrl: config.mediaBaseUrl,
  },
  { logLevel: config.logLevel },
);

const shutdown = async () => {
  await app.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ port: config.port, host: config.host });
