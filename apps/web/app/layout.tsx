import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import type { NavigationVM } from '@parts/contracts';
import { SearchBox } from '@/components/SearchBox';
import { bffGet } from '@/lib/bff';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'Industrial Parts Co. — New, Surplus & Refurbished Automation Parts', template: '%s' },
  description: 'Find PLCs, drives, servo motors, sensors and power components — new, surplus and refurbished, with warranty.',
  applicationName: 'Industrial Parts Co.',
  appleWebApp: { capable: true, title: 'IPC', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#183f72' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Navigation failing must not take the whole site down.
  const nav = await bffGet<NavigationVM>('/bff/navigation', { revalidate: 300 }).catch(() => null);

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        <header className="bg-brand-900 text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3 md:flex-nowrap">
            <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-extrabold tracking-tight">
              <span className="grid h-8 px-1.5 place-items-center rounded bg-accent-400 text-xs text-brand-900">IPC</span>
              Industrial Parts Co.
            </Link>
            <div className="order-last w-full md:order-none md:flex-1">
              <SearchBox />
            </div>
            <nav aria-label="Account" className="ml-auto flex items-center gap-4 text-sm md:ml-0">
              <Link href="/rfq" className="hover:text-accent-400">Request a quote</Link>
              <span className="text-white/50" title="Coming in the next phase">Cart (0)</span>
            </nav>
          </div>
          {nav && (
            <nav aria-label="Categories" className="bg-brand-700">
              <ul className="mx-auto flex max-w-7xl gap-6 overflow-x-auto px-4 py-2 text-sm">
                {nav.categories.map((c) => (
                  <li key={c.slug} className="shrink-0">
                    <Link href={`/c/${c.slug}`} className="hover:text-accent-400">{c.name}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </header>

        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-6 text-sm text-slate-500">
            © {new Date().getFullYear()} Industrial Parts Co. · Demo catalog data, fictional manufacturers.
          </div>
        </footer>
      </body>
    </html>
  );
}
