# Industrial Parts Platform

React PWA storefront for new, surplus and refurbished industrial automation parts.
Architecture: **Next.js web app → BFF → domain microservices**.

```
apps/web                 Next.js 16 (App Router, SSR/ISR, Tailwind 4, PWA manifest)      :3000
apps/bff                 Backend-for-Frontend (Fastify) – screen-shaped view models     :4000
services/catalog-service Catalog domain service (Fastify + SQLite/FTS5)                  :4001
packages/contracts       BFF ⇄ client view-model types & query schemas (zod)
```

## Run it

Requires Node.js ≥ 24 (TypeScript runs natively; no build step for services).

```bash
npm install
npm run dev        # starts catalog, BFF and web together
# open http://localhost:3000
```

The catalog database (`services/catalog-service/catalog.db`) is created and seeded automatically on first start.
`npm run seed` rebuilds it from scratch. Seed manufacturers and part numbers are fictional.

```bash
npm test           # catalog-service + BFF tests (node:test)
npm run typecheck
```

## Request flow

| Browser URL | Web page | BFF endpoint | Catalog calls |
|---|---|---|---|
| `/` | home | `GET /bff/navigation` | categories, manufacturers |
| `/search?q=` | search results | `GET /bff/search` | `GET /v1/products` |
| `/c/{category}` | category listing | `/bff/navigation` + `/bff/search?category=` | |
| `/manufacturers/{slug}` | brand page | `GET /bff/manufacturers/{slug}` + search | |
| `/p/{manufacturer}/{partNumber}` | product detail | `GET /bff/pages/product/{mfr}/{pn}` | lookup + related (+ pricing, inventory) |

Server components call the BFF directly (`BFF_URL`). The browser reaches it same-origin via the `/bff/*` rewrite in `next.config.ts`.

## BFF principles

- **One call per screen.** The BFF aggregates downstream services in parallel and returns view models from `@parts/contracts`.
- **Degrade, don't fail.** Pricing, inventory and related products are optional. If one fails, the section is listed in `degraded`, the offer falls back to *Request a quote*, and the page still renders. Only a catalog failure returns a 502.
- **Resilience per upstream:** 2 s timeout, one retry with jitter on network errors and 5xx responses, and a circuit breaker (`src/lib`).
- **Caching:** in-process TTL cache with in-flight de-duplication (move to Redis for multiple replicas). Public responses send `s-maxage` + `stale-while-revalidate` for the CDN.
- Pricing and inventory are ports (`src/clients/*-client.ts`) with null implementations until those services exist.

## Configuration

| Variable | Default | Used by |
|---|---|---|
| `CATALOG_DB_PATH` | `services/catalog-service/catalog.db` | catalog |
| `CATALOG_AUTO_SEED` | `true` | catalog |
| `CATALOG_URL` | `http://127.0.0.1:4001` | BFF |
| `BFF_URL` | `http://127.0.0.1:4000` | web |
| `SITE_URL` | `http://localhost:3000` | web (canonical URLs) |
| `LOG_LEVEL` | `info` | catalog, BFF |
| `CATALOG_MEDIA_DIR` | `services/catalog-service/media` | catalog (dev stand-in for object storage) |
| `CATALOG_SERVE_MEDIA` | `true` | catalog (serve `/media/*`; turn off when a CDN serves images) |
| `MEDIA_BASE_URL` | `/media` | BFF: prefix for image URLs (set to the CDN in production) |
| `MEDIA_ORIGIN` | `http://127.0.0.1:4001/media` | web: dev proxy target for `/media/*` |

## Product images

Each product has an ordered gallery (`product_images`). The catalog stores **paths** relative to the media origin, and the BFF turns them into URLs using `MEDIA_BASE_URL`. Pointing images at a CDN is therefore a config change, not a data migration.
In dev the seed generates SVG illustrations (a product view and a nameplate) into `CATALOG_MEDIA_DIR`. Media is served with `Content-Security-Policy: default-src 'none'; sandbox` and `nosniff`, so uploaded SVGs can't run scripts.

## Roadmap status

- [x] Catalog vertical slice: service, BFF, web (search, facets, category, brand, product page, SEO)
- [ ] Pricing + Inventory services → real prices and stock on product cards and the product page
- [ ] Service worker (offline shell, image caching), install prompt
- [ ] Sitemaps, Postgres + OpenSearch, Docker Compose
- [ ] Cart & checkout, accounts/auth (BFF token handler), RFQ / repair / surplus flows
