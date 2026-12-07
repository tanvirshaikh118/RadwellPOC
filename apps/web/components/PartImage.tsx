import type { ImageVM } from '@parts/contracts';

/**
 * Product image with a placeholder fallback. Width/height reserve space (no layout shift).
 * When real photography moves to a CDN, swap <img> for next/image with `images.remotePatterns`.
 */
export function PartImage({
  image,
  partNumber,
  size = 'md',
  priority = false,
}: {
  image: ImageVM | null;
  partNumber: string;
  size?: 'md' | 'lg';
  priority?: boolean;
}) {
  const box = 'aspect-[4/3] w-full rounded-lg';
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image.url}
        alt={image.alt}
        width={400}
        height={300}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        className={`${box} border border-slate-100 bg-white object-contain`}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={`${partNumber} (image unavailable)`}
      className={`${box} flex flex-col items-center justify-center gap-2 border border-slate-200 bg-gradient-to-br from-white to-slate-100 text-slate-400`}
    >
      <svg viewBox="0 0 24 24" className={size === 'lg' ? 'h-20 w-20' : 'h-10 w-10'} fill="none" stroke="currentColor" strokeWidth={1.2} aria-hidden>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M9 4v-2M15 4v-2M9 22v-2M15 22v-2M4 9h-2M4 15h-2M22 9h-2M22 15h-2" />
        <rect x="8" y="8" width="8" height="8" rx="1" />
      </svg>
      <span className={`font-mono font-semibold text-slate-500 ${size === 'lg' ? 'text-lg' : 'text-xs'}`}>{partNumber}</span>
    </div>
  );
}
