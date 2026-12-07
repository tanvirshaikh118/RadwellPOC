import { DatabaseSync } from 'node:sqlite';

const MIGRATIONS: string[] = [
  /* v1 */ `
  CREATE TABLE manufacturers (
    id          INTEGER PRIMARY KEY,
    slug        TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE categories (
    id         INTEGER PRIMARY KEY,
    slug       TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    parent_id  INTEGER REFERENCES categories(id),
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE products (
    id               INTEGER PRIMARY KEY,
    manufacturer_id  INTEGER NOT NULL REFERENCES manufacturers(id),
    category_id      INTEGER NOT NULL REFERENCES categories(id),
    part_number      TEXT NOT NULL,
    part_number_norm TEXT NOT NULL,
    title            TEXT NOT NULL,
    description      TEXT NOT NULL DEFAULT '',
    specifications   TEXT NOT NULL DEFAULT '[]',
    image_url        TEXT,
    datasheet_url    TEXT,
    updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (manufacturer_id, part_number)
  );
  CREATE INDEX idx_products_pn_norm  ON products(part_number_norm);
  CREATE INDEX idx_products_category ON products(category_id);

  CREATE TABLE skus (
    id              INTEGER PRIMARY KEY,
    product_id      INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku             TEXT NOT NULL UNIQUE,
    condition       TEXT NOT NULL CHECK (condition IN ('NEW', 'NEW_SURPLUS', 'REFURBISHED')),
    warranty_months INTEGER NOT NULL
  );
  CREATE INDEX idx_skus_product ON skus(product_id);

  -- Full-text index; rowid = products.id
  CREATE VIRTUAL TABLE products_fts USING fts5(part_number, title, description, manufacturer);
  `,
  /* v2: image gallery. Paths are relative to the media origin (object storage behind a CDN). */ `
  CREATE TABLE product_images (
    id         INTEGER PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    path       TEXT NOT NULL,
    alt        TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_product_images_product ON product_images(product_id, sort_order);
  INSERT INTO product_images (product_id, path, alt, sort_order)
    SELECT id, image_url, title, 0 FROM products WHERE image_url IS NOT NULL;
  ALTER TABLE products DROP COLUMN image_url;
  `,
];

export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  migrate(db);
  return db;
}

function migrate(db: DatabaseSync): void {
  const { user_version: current } = db.prepare('PRAGMA user_version').get() as { user_version: number };
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[v]!);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

/** "1756-L71/B" → "1756L71B". Used for punctuation-insensitive part-number lookup. */
export function normalizePartNumber(pn: string): string {
  return pn.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
