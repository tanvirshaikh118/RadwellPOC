import path from 'node:path';

export const config = {
  port: Number(process.env.PORT ?? 4001),
  host: process.env.HOST ?? '127.0.0.1',
  dbPath: process.env.CATALOG_DB_PATH ?? path.resolve(import.meta.dirname, '../catalog.db'),
  /** Dev stand-in for object storage; served at /media. In production images live in S3/Blob behind a CDN. */
  mediaDir: process.env.CATALOG_MEDIA_DIR ?? path.resolve(import.meta.dirname, '../media'),
  serveMedia: (process.env.CATALOG_SERVE_MEDIA ?? 'true') === 'true',
  autoSeed: (process.env.CATALOG_AUTO_SEED ?? 'true') === 'true',
  logLevel: process.env.LOG_LEVEL ?? 'info',
};
