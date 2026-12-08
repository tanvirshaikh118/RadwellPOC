import { CircuitBreaker } from './circuit-breaker.ts';
import { BadRequestError, NotFoundError, UpstreamError } from './errors.ts';

export interface HttpClientOptions {
  service: string;
  baseUrl: string;
  timeoutMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
}

/** JSON-over-HTTP client for one downstream service: timeout + retry + circuit breaker. */
export class HttpClient {
  private readonly breaker = new CircuitBreaker();
  private readonly opts: Required<HttpClientOptions>;

  constructor(opts: HttpClientOptions) {
    this.opts = { timeoutMs: 2_000, retries: 1, fetchImpl: fetch, ...opts };
  }

  async get<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T> {
    const { service, baseUrl, timeoutMs, retries, fetchImpl } = this.opts;
    const url = new URL(path, baseUrl);
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
    }

    if (!this.breaker.canRequest()) throw new UpstreamError(service, 'circuit open');

    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0) await sleep(50 * 2 ** attempt + Math.random() * 50);
      try {
        const res = await fetchImpl(url, {
          signal: AbortSignal.timeout(timeoutMs),
          headers: { accept: 'application/json' },
        });
        if (res.status === 404) {
          this.breaker.success();
          throw new NotFoundError(`${service}: ${url.pathname} not found`);
        }
        if (res.status === 400 || res.status === 422) {
          // Validation failure caused by the caller's input: surface as 400, don't retry, don't trip the breaker.
          this.breaker.success();
          throw new BadRequestError(`${service}: ${url.pathname} rejected the request (${res.status})`);
        }
        if (res.status >= 500) throw new UpstreamError(service, `HTTP ${res.status}`);
        if (!res.ok) {
          // 4xx other than 404 is a bug in our request — don't retry, don't trip the breaker.
          throw new UpstreamError(service, `HTTP ${res.status}: ${await res.text()}`);
        }
        this.breaker.success();
        return (await res.json()) as T;
      } catch (err) {
        if (err instanceof NotFoundError || err instanceof BadRequestError) throw err;
        if (err instanceof UpstreamError && !/HTTP 5\d\d/.test(err.message)) throw err;
        lastError = err;
      }
    }
    this.breaker.failure();
    throw lastError instanceof UpstreamError
      ? lastError
      : new UpstreamError(service, 'request failed', { cause: lastError });
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
