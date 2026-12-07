export interface Price {
  amount: number;
  currency: string;
}

/** Port to the Pricing service. Prices are per SKU (one SKU per product condition). */
export interface PricingClient {
  getPrices(skus: string[], currency: string): Promise<Map<string, Price>>;
}

/** Used until the Pricing service exists: no prices → every offer becomes "Request a quote". */
export class NullPricingClient implements PricingClient {
  async getPrices(): Promise<Map<string, Price>> {
    return new Map();
  }
}
