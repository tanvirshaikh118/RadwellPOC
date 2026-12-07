import type {
  Category,
  Manufacturer,
  Product,
  ProductSearchParams,
  ProductSearchResult,
} from '@parts/catalog-service/contract';
import { HttpClient } from '../lib/http.ts';

export interface CatalogClient {
  listManufacturers(): Promise<Manufacturer[]>;
  getManufacturer(slug: string): Promise<Manufacturer>;
  listCategories(): Promise<Category[]>;
  searchProducts(params: ProductSearchParams): Promise<ProductSearchResult>;
  getProduct(manufacturer: string, partNumber: string): Promise<Product>;
  getRelated(productId: number, limit: number): Promise<Product[]>;
}

export class HttpCatalogClient implements CatalogClient {
  private readonly http: HttpClient;

  constructor(baseUrl: string, fetchImpl?: typeof fetch) {
    this.http = new HttpClient({ service: 'catalog', baseUrl, ...(fetchImpl && { fetchImpl }) });
  }

  async listManufacturers() {
    return (await this.http.get<{ items: Manufacturer[] }>('/v1/manufacturers')).items;
  }
  getManufacturer(slug: string) {
    return this.http.get<Manufacturer>(`/v1/manufacturers/${encodeURIComponent(slug)}`);
  }
  async listCategories() {
    return (await this.http.get<{ items: Category[] }>('/v1/categories')).items;
  }
  searchProducts(p: ProductSearchParams) {
    return this.http.get<ProductSearchResult>('/v1/products', { ...p });
  }
  getProduct(manufacturer: string, partNumber: string) {
    return this.http.get<Product>('/v1/products/lookup', { manufacturer, partNumber });
  }
  async getRelated(productId: number, limit: number) {
    return (await this.http.get<{ items: Product[] }>(`/v1/products/${productId}/related`, { limit })).items;
  }
}
