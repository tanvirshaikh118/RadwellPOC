import Link from 'next/link';
import type { ProductCardVM } from '@parts/contracts';
import { ConditionBadges } from './ConditionBadges';
import { PartImage } from './PartImage';

export function ProductCard({ product }: { product: ProductCardVM }) {
  return (
    <article className="group relative flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-600 hover:shadow-md">
      <PartImage image={product.image} partNumber={product.partNumber} />
      <div className="flex flex-1 flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{product.manufacturer.name}</p>
        <h3 className="font-mono text-base font-bold text-brand-700">
          <Link href={product.url} className="after:absolute after:inset-0">
            {product.partNumber}
          </Link>
        </h3>
        <p className="line-clamp-2 text-sm text-slate-600">{product.title}</p>
      </div>
      <ConditionBadges conditions={product.availableConditions} />
      <p className="text-sm font-semibold">
        {product.priceFrom ? (
          <>
            <span className="font-normal text-slate-500">From </span>
            {product.priceFrom.formatted}
          </>
        ) : (
          <span className="text-brand-600">Request a quote</span>
        )}
      </p>
    </article>
  );
}
