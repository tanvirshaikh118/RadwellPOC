'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { OfferVM } from '@parts/contracts';

const AVAILABILITY_STYLE: Record<OfferVM['availability']['status'], string> = {
  IN_STOCK: 'text-emerald-700',
  LOW_STOCK: 'text-amber-700',
  OUT_OF_STOCK: 'text-red-700',
  UNKNOWN: 'text-slate-600',
};

export function OfferSelector({ offers, manufacturer, partNumber }: { offers: OfferVM[]; manufacturer: string; partNumber: string }) {
  const [selectedSku, setSelectedSku] = useState(offers[0]?.sku);
  const selected = offers.find((o) => o.sku === selectedSku) ?? offers[0];
  if (!selected) return null;

  const quoteHref = `/rfq?${new URLSearchParams({ manufacturer, partNumber, condition: selected.condition })}`;

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Condition</legend>
        <div className="grid gap-2">
          {offers.map((o) => (
            <label
              key={o.sku}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 transition ${o.sku === selected.sku ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-slate-200 hover:border-slate-400'}`}
            >
              <span className="flex items-center gap-3">
                <input type="radio" name="offer" value={o.sku} checked={o.sku === selected.sku} onChange={() => setSelectedSku(o.sku)} className="accent-brand-600" />
                <span>
                  <span className="block font-medium">{o.conditionLabel}</span>
                  <span className="block text-xs text-slate-500">{o.warrantyMonths}-month warranty</span>
                </span>
              </span>
              <span className="text-right font-semibold">{o.price ? o.price.formatted : <span className="text-sm font-medium text-brand-600">Quote</span>}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className={`text-sm font-medium ${AVAILABILITY_STYLE[selected.availability.status]}`}>{selected.availability.label}</p>

      {selected.action === 'ADD_TO_CART' ? (
        <button type="button" disabled title="Cart arrives in the next phase" className="w-full rounded-lg bg-accent-400 py-3 font-bold text-brand-900 disabled:cursor-not-allowed disabled:opacity-60">
          Add to cart
        </button>
      ) : (
        <Link href={quoteHref} className="block w-full rounded-lg bg-brand-600 py-3 text-center font-bold text-white hover:bg-brand-700">
          Request a quote
        </Link>
      )}
      <p className="text-xs text-slate-500">SKU: <span className="font-mono">{selected.sku}</span></p>
    </div>
  );
}
