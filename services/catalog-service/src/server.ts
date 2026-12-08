import fs from 'node:fs';
import { buildApp } from './app.ts';
import { config } from './config.ts';
import { openDatabase } from './db.ts';
import { SqliteCatalogRepository } from './repository.ts';
import { autoSeedIfEmpty } from './seed.ts';

const db = openDatabase(config.dbPath);
// Dev convenience: seed an EMPTY database only. Never re-seed existing data —
// seedCatalog deletes every catalog row first.
const seeded = config.autoSeed ? autoSeedIfEmpty(db, { mediaDir: config.mediaDir }) : null;
if (seeded) {
  console.log(`[catalog] seeded ${seeded.products} dev products, ${seeded.images} images`);
} else if (config.serveMedia && !fs.existsSync(config.mediaDir)) {
  console.warn(`[catalog] media directory ${config.mediaDir} not found; run "npm run seed" to regenerate dev images`);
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
