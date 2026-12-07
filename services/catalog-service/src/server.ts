import fs from 'node:fs';
import { buildApp } from './app.ts';
import { config } from './config.ts';
import { openDatabase } from './db.ts';
import { SqliteCatalogRepository } from './repository.ts';
import { isEmpty, seedCatalog } from './seed.ts';

const db = openDatabase(config.dbPath);
// Dev convenience: (re)seed when the DB is empty or the media files are missing.
if (config.autoSeed && (isEmpty(db) || !fs.existsSync(config.mediaDir))) {
  const { products, images } = seedCatalog(db, { mediaDir: config.mediaDir });
  console.log(`[catalog] seeded ${products} dev products, ${images} images`);
}

const app = buildApp(new SqliteCatalogRepository(db), {
  logLevel: config.logLevel,
  mediaDir: config.serveMedia ? config.mediaDir : undefined,
});

const shutdown = async () => {
  await app.close();
  db.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ port: config.port, host: config.host });
