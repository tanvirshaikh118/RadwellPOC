import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { normalizePartNumber } from './db.ts';
import type {
  Category,
  Condition,
  FacetCount,
  Manufacturer,
  Product,
  ProductSearchParams,
  ProductSearchResult,
} from './contract.ts';

/**
 * Persistence port for the catalog. Async so a Postgres implementation can drop in
 * without touching routes or tests.
 */
export interface CatalogRepository {
  listManufacturers(): Promise<Manufacturer[]>;
  getManufacturer(slug: string): Promise<Manufacturer | null>;
  listCategories(): Promise<Category[]>;
  searchProducts(params: ProductSearchParams): Promise<ProductSearchResult>;
  getProductByPartNumber(manufacturerSlug: string, partNumber: string): Promise<Product | null>;
  getRelatedProducts(productId: number, limit: number): Promise<Product[]>;
}

interface ProductRow {
  id: number;
  part_number: string;
  title: string;
  description: string;
  specifications: string;
  datasheet_url: string | null;
  updated_at: string;
  category_id: number;
  m_slug: string;
  m_name: string;
}

interface SkuRow {
  product_id: number;
  sku: string;
  condition: Condition;
  warranty_months: number;
}

interface ImageRow {
  product_id: number;
  path: string;
  alt: string;
}

interface CategoryRow {
  id: number;
  slug: string;
  name: string;
  parent_id: number | null;
  sort_order: number;
  product_count: number;
}

const PRODUCT_COLUMNS = `
  p.id, p.part_number, p.title, p.description, p.specifications,
  p.datasheet_url, p.updated_at, p.category_id, m.slug AS m_slug, m.name AS m_name`;

const CATEGORY_SUBTREE = `
  WITH RECURSIVE sub(id) AS (
    SELECT id FROM categories WHERE slug = ?
    UNION ALL
    SELECT c.id FROM categories c JOIN sub ON c.parent_id = sub.id
  ) SELECT id FROM sub`;

/** Turns free text into a safe FTS5 prefix query: `servo 480v` → `"servo"* "480v"*`. */
export function toFtsQuery(q: string): string {
  return q
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 8)
    .map((t) => `"${t}"*`)
    .join(' ');
}

export class SqliteCatalogRepository implements CatalogRepository {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  async listManufacturers(): Promise<Manufacturer[]> {
    const rows = this.db
      .prepare(
        `SELECT m.slug, m.name, m.description, COUNT(p.id) AS product_count
         FROM manufacturers m LEFT JOIN products p ON p.manufacturer_id = m.id
         GROUP BY m.id ORDER BY m.name`,
      )
      .all() as { slug: string; name: string; description: string; product_count: number }[];
    return rows.map((r) => ({ slug: r.slug, name: r.name, description: r.description, productCount: r.product_count }));
  }

  async getManufacturer(slug: string): Promise<Manufacturer | null> {
    const all = await this.listManufacturers();
    return all.find((m) => m.slug === slug) ?? null;
  }

  async listCategories(): Promise<Category[]> {
    const rows = this.categoryRows();
    const byId = new Map(rows.map((r) => [r.id, r]));
    return rows.map((r) => ({
      slug: r.slug,
      name: r.name,
      parentSlug: r.parent_id === null ? null : (byId.get(r.parent_id)?.slug ?? null),
      sortOrder: r.sort_order,
      productCount: r.product_count,
    }));
  }

  async searchProducts(params: ProductSearchParams): Promise<ProductSearchResult> {
    const { page, pageSize } = params;
    const where = this.buildWhere(params);
    const from = 'FROM products p JOIN manufacturers m ON m.id = p.manufacturer_id';

    const { total } = this.db
      .prepare(`SELECT COUNT(*) AS total ${from} ${where.sql}`)
      .get(...where.args) as { total: number };

    const norm = params.q ? normalizePartNumber(params.q) : '';
    const orderBy = norm
      ? `ORDER BY (p.part_number_norm = ?) DESC, (p.part_number_norm LIKE ?) DESC, m.name, p.part_number`
      : `ORDER BY m.name, p.part_number`;
    const orderArgs: SQLInputValue[] = norm ? [norm, `${norm}%`] : [];

    const rows = this.db
      .prepare(`SELECT ${PRODUCT_COLUMNS} ${from} ${where.sql} ${orderBy} LIMIT ? OFFSET ?`)
      .all(...where.args, ...orderArgs, pageSize, (page - 1) * pageSize) as unknown as ProductRow[];

    // Facet counts ignore their own dimension, so users can switch between values.
    const mfrWhere = this.buildWhere(params, 'manufacturer');
    const manufacturers = this.db
      .prepare(
        `SELECT m.slug, m.name, COUNT(*) AS count ${from} ${mfrWhere.sql}
         GROUP BY m.id ORDER BY count DESC, m.name`,
      )
      .all(...mfrWhere.args) as unknown as FacetCount[];

    const catWhere = this.buildWhere(params, 'category');
    const categories = this.db
      .prepare(
        `SELECT c.slug, c.name, COUNT(*) AS count ${from} JOIN categories c ON c.id = p.category_id
         ${catWhere.sql} GROUP BY c.id ORDER BY count DESC, c.name`,
      )
      .all(...catWhere.args) as unknown as FacetCount[];

    return {
      items: this.hydrate(rows),
      total,
      page,
      pageSize,
      facets: { manufacturers, categories },
    };
  }

  async getProductByPartNumber(manufacturerSlug: string, partNumber: string): Promise<Product | null> {
    // Exact match first, then punctuation-insensitive (e.g. "vx5l32" finds "VX-5L32").
    const row = this.db
      .prepare(
        `SELECT ${PRODUCT_COLUMNS}
         FROM products p JOIN manufacturers m ON m.id = p.manufacturer_id
         WHERE m.slug = ? AND (p.part_number = ? OR p.part_number_norm = ?)
         ORDER BY (p.part_number = ?) DESC LIMIT 1`,
      )
      .get(manufacturerSlug, partNumber, normalizePartNumber(partNumber), partNumber) as ProductRow | undefined;
    return row ? this.hydrate([row])[0]! : null;
  }

  async getRelatedProducts(productId: number, limit: number): Promise<Product[]> {
    const rows = this.db
      .prepare(
        `SELECT ${PRODUCT_COLUMNS}
         FROM products p JOIN manufacturers m ON m.id = p.manufacturer_id
         JOIN products src ON src.id = ?
         WHERE p.category_id = src.category_id AND p.id <> src.id
         ORDER BY (p.manufacturer_id = src.manufacturer_id) DESC, p.part_number
         LIMIT ?`,
      )
      .all(productId, limit) as unknown as ProductRow[];
    return this.hydrate(rows);
  }

  // ---------- internals ----------

  private buildWhere(
    params: ProductSearchParams,
    exclude?: 'manufacturer' | 'category',
  ): { sql: string; args: SQLInputValue[] } {
    const clauses: string[] = [];
    const args: SQLInputValue[] = [];

    if (params.q) {
      const norm = normalizePartNumber(params.q);
      const fts = toFtsQuery(params.q);
      const parts: string[] = [];
      if (norm) {
        parts.push('p.part_number_norm LIKE ?');
        args.push(`%${norm}%`);
      }
      if (fts) {
        parts.push('p.id IN (SELECT rowid FROM products_fts WHERE products_fts MATCH ?)');
        args.push(fts);
      }
      if (parts.length) clauses.push(`(${parts.join(' OR ')})`);
    }
    if (params.manufacturer && exclude !== 'manufacturer') {
      clauses.push('m.slug = ?');
      args.push(params.manufacturer);
    }
    if (params.category && exclude !== 'category') {
      clauses.push(`p.category_id IN (${CATEGORY_SUBTREE})`);
      args.push(params.category);
    }
    return { sql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', args };
  }

  private categoryRows(): CategoryRow[] {
    return this.db
      .prepare(
        `SELECT c.id, c.slug, c.name, c.parent_id, c.sort_order, COUNT(p.id) AS product_count
         FROM categories c LEFT JOIN products p ON p.category_id = c.id
         GROUP BY c.id ORDER BY c.sort_order, c.name`,
      )
      .all() as unknown as CategoryRow[];
  }

  private hydrate(rows: ProductRow[]): Product[] {
    if (rows.length === 0) return [];

    const ids = rows.map((r) => r.id);
    const skuRows = this.db
      .prepare(
        `SELECT product_id, sku, condition, warranty_months FROM skus
         WHERE product_id IN (${ids.map(() => '?').join(',')})
         ORDER BY CASE condition WHEN 'NEW' THEN 0 WHEN 'NEW_SURPLUS' THEN 1 ELSE 2 END`,
      )
      .all(...ids) as unknown as SkuRow[];
    const skusByProduct = Map.groupBy(skuRows, (s) => s.product_id);

    const imageRows = this.db
      .prepare(
        `SELECT product_id, path, alt FROM product_images
         WHERE product_id IN (${ids.map(() => '?').join(',')})
         ORDER BY product_id, sort_order, id`,
      )
      .all(...ids) as unknown as ImageRow[];
    const imagesByProduct = Map.groupBy(imageRows, (i) => i.product_id);

    const cats = new Map(this.categoryRows().map((c) => [c.id, c]));
    const pathOf = (categoryId: number) => {
      const path: { slug: string; name: string }[] = [];
      for (let c = cats.get(categoryId); c; c = c.parent_id === null ? undefined : cats.get(c.parent_id)) {
        path.unshift({ slug: c.slug, name: c.name });
      }
      return path;
    };

    return rows.map((r) => {
      const categoryPath = pathOf(r.category_id);
      return {
        id: r.id,
        partNumber: r.part_number,
        title: r.title,
        description: r.description,
        manufacturer: { slug: r.m_slug, name: r.m_name },
        category: categoryPath.at(-1)!,
        categoryPath,
        specifications: JSON.parse(r.specifications) as Product['specifications'],
        images: (imagesByProduct.get(r.id) ?? []).map((i) => ({ path: i.path, alt: i.alt })),
        datasheetUrl: r.datasheet_url,
        skus: (skusByProduct.get(r.id) ?? []).map((s) => ({
          sku: s.sku,
          condition: s.condition,
          warrantyMonths: s.warranty_months,
        })),
        updatedAt: r.updated_at,
      };
    });
  }
}
