export const config = {
  port: Number(process.env.PORT ?? 4000),
  host: process.env.HOST ?? '127.0.0.1',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  catalogUrl: process.env.CATALOG_URL ?? 'http://127.0.0.1:4001',
  /** Base for product image URLs: the CDN in production; '/media' (proxied by the web app) in dev. */
  mediaBaseUrl: process.env.MEDIA_BASE_URL ?? '/media',
  defaultCurrency: process.env.DEFAULT_CURRENCY ?? 'USD',
};
