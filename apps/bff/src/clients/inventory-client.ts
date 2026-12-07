export interface Availability {
  quantity: number;
}

/** Port to the Inventory service. */
export interface InventoryClient {
  getAvailability(skus: string[]): Promise<Map<string, Availability>>;
}

/** Used until the Inventory service exists: availability is reported as unknown. */
export class NullInventoryClient implements InventoryClient {
  async getAvailability(): Promise<Map<string, Availability>> {
    return new Map();
  }
}
