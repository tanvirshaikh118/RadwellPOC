import 'server-only';

const BFF_URL = process.env.BFF_URL ?? 'http://127.0.0.1:4000';

export class BffError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Server-side GET to the BFF. Returns null on 404 so pages can call notFound().
 * `revalidate` gives ISR-style caching of the response in Next's data cache.
 */
export async function bffGet<T>(
  path: string,
  opts: { revalidate?: number; tags?: string[] } = {},
): Promise<T | null> {
  const res = await fetch(`${BFF_URL}${path}`, {
    headers: { accept: 'application/json' },
    next: { revalidate: opts.revalidate ?? 60, ...(opts.tags && { tags: opts.tags }) },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new BffError(res.status, `BFF ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

/** Next's searchParams values can be string | string[]; take the first. */
export function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
