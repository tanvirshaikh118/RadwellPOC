import type { Category, Product } from '@parts/catalog-service/contract';
import {
  CONDITION_LABELS,
  productPath,
  type CategoryNode,
  type FacetValue,
  type ImageVM,
  type MoneyVM,
  type OfferVM,
  type ProductCardVM,
} from '@parts/contracts';
import type { Availability } from './clients/inventory-client.ts';
import type { Price } from './clients/pricing-client.ts';

const LOW_STOCK_THRESHOLD = 3;

export function toImages(p: Product, mediaBaseUrl: string): ImageVM[] {
  const base = mediaBaseUrl.replace(/\/+$/, '');
  return p.images.map((i) => ({ url: `${base}/${i.path.split('/').map(encodeURIComponent).join('/')}`, alt: i.alt }));
}

export function toMoney(price: Price): MoneyVM {
  return {
    amount: price.amount,
    currency: price.currency,
    formatted: new Intl.NumberFormat('en-US', { style: 'currency', currency: price.currency }).format(price.amount),
  };
}

export function toOffer(
  sku: Product['skus'][number],
  price: Price | undefined,
  stock: Availability | undefined,
): OfferVM {
  let availability: OfferVM['availability'];
  if (!stock) availability = { status: 'UNKNOWN', label: 'Contact us for availability', quantity: null };
  else if (stock.quantity <= 0) availability = { status: 'OUT_OF_STOCK', label: 'Out of stock', quantity: 0 };
  else if (stock.quantity <= LOW_STOCK_THRESHOLD)
    availability = { status: 'LOW_STOCK', label: `Only ${stock.quantity} left`, quantity: stock.quantity };
  else availability = { status: 'IN_STOCK', label: 'In stock', quantity: stock.quantity };

  const purchasable = price !== undefined && availability.status !== 'OUT_OF_STOCK';
  return {
    sku: sku.sku,
    condition: sku.condition,
    conditionLabel: CONDITION_LABELS[sku.condition],
    warrantyMonths: sku.warrantyMonths,
    price: price ? toMoney(price) : null,
    availability,
    action: purchasable ? 'ADD_TO_CART' : 'REQUEST_QUOTE',
  };
}

export function toCard(p: Product, prices: Map<string, Price>, mediaBaseUrl: string): ProductCardVM {
  const productPrices = p.skus.map((s) => prices.get(s.sku)).filter((x): x is Price => x !== undefined);
  const lowest = productPrices.sort((a, b) => a.amount - b.amount)[0];
  return {
    url: productPath(p.manufacturer.slug, p.partNumber),
    partNumber: p.partNumber,
    title: p.title,
    manufacturer: p.manufacturer,
    category: p.category,
    image: toImages(p, mediaBaseUrl)[0] ?? null,
    availableConditions: p.skus.map((s) => s.condition),
    priceFrom: lowest ? toMoney(lowest) : null,
  };
}

/** Flat list → tree, with product counts rolled up from descendants. */
export function toCategoryTree(categories: Category[]): CategoryNode[] {
  const nodes = new Map<string, CategoryNode & { sortOrder: number }>();
  for (const c of categories) {
    nodes.set(c.slug, { slug: c.slug, name: c.name, productCount: c.productCount, children: [], sortOrder: c.sortOrder });
  }
  const roots: (CategoryNode & { sortOrder: number })[] = [];
  for (const c of categories) {
    const node = nodes.get(c.slug)!;
    const parent = c.parentSlug ? nodes.get(c.parentSlug) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  const finish = (n: CategoryNode & { sortOrder?: number }): CategoryNode => {
    const children = (n.children as (CategoryNode & { sortOrder: number })[])
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(finish);
    return {
      slug: n.slug,
      name: n.name,
      children,
      productCount: n.productCount + children.reduce((sum, c) => sum + c.productCount, 0),
    };
  };
  return roots.sort((a, b) => a.sortOrder - b.sortOrder).map(finish);
}

export function toFacet(
  values: { slug: string; name: string; count: number }[],
  selected: string | undefined,
): FacetValue[] {
  return values.map((v) => ({ value: v.slug, label: v.name, count: v.count, selected: v.slug === selected }));
}
