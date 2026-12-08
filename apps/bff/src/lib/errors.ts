/** Downstream returned 404 — maps to a 404 for the client. */
export class NotFoundError extends Error {}

/** Downstream rejected the request as invalid (400/422): a client error, not an outage. */
export class BadRequestError extends Error {}

/** Downstream unreachable, timed out, 5xx, or circuit open — maps to 502. */
export class UpstreamError extends Error {
  readonly service: string;
  constructor(service: string, message: string, options?: { cause?: unknown }) {
    super(`[${service}] ${message}`, options);
    this.service = service;
  }
}
