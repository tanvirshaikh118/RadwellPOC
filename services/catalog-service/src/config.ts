import path from 'node:path';

const isProduction = process.env.NODE_ENV === 'production';

export const config = {
  port: Number(process.env.PORT ?? 4001),
  host: process.env.HOST ?? '127.0.0.1',
  dbPath: process.env.CATALOG_DB_PATH ?? path.resolve(import.meta.dirname, '../catalog.db'),
  /** Dev stand-in for object storage; served at /media. In production images live in S3/Blob behind a CDN. */
  mediaDir: process.env.CATALOG_MEDIA_DIR ?? path.resolve(import.meta.dirname, '../media'),
  serveMedia: (process.env.CATALOG_SERVE_MEDIA ?? String(!isProduction)) === 'true',
  /** Seeds fictional dev data into an empty DB. Off by default in production. */
  autoSeed: (process.env.CATALOG_AUTO_SEED ?? String(!isProduction)) === 'true',
  logLevel: process.env.LOG_LEVEL ?? 'info',
};
