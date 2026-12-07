import type { NextConfig } from 'next';

const BFF_URL = process.env.BFF_URL ?? 'http://127.0.0.1:4000';
// Dev only: the catalog service stands in for object storage. In production MEDIA_BASE_URL (BFF) points at the CDN.
const MEDIA_ORIGIN = process.env.MEDIA_ORIGIN ?? 'http://127.0.0.1:4001/media';

const nextConfig: NextConfig = {
  transpilePackages: ['@parts/contracts'],
  poweredByHeader: false,
  // Browser → same-origin /bff/* → BFF. Keeps cookies first-party and avoids CORS.
  async rewrites() {
    return [
      { source: '/bff/:path*', destination: `${BFF_URL}/bff/:path*` },
      { source: '/media/:path*', destination: `${MEDIA_ORIGIN}/:path*` },
    ];
  },
};

export default nextConfig;
