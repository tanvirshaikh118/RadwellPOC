'use client';

import { useState } from 'react';
import type { ImageVM } from '@parts/contracts';
import { PartImage } from './PartImage';

export function ProductGallery({ images, partNumber }: { images: ImageVM[]; partNumber: string }) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? null;

  return (
    <div className="space-y-3">
      <PartImage image={current} partNumber={partNumber} size="lg" priority />
      {images.length > 1 && (
        <ul className="grid grid-cols-4 gap-2" aria-label="Product images">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show image ${i + 1} of ${images.length}: ${img.alt}`}
                aria-current={i === active ? 'true' : undefined}
                className={`block w-full overflow-hidden rounded-md border-2 bg-white transition ${i === active ? 'border-brand-600' : 'border-transparent hover:border-slate-300'}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt="" width={100} height={75} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
