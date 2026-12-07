import Link from 'next/link';

export function Breadcrumbs({ items }: { items: { label: string; url: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={item.url} className="flex items-center gap-1">
              {last ? (
                <span aria-current="page" className="font-medium text-slate-800">{item.label}</span>
              ) : (
                <>
                  <Link href={item.url} className="hover:text-brand-600 hover:underline">{item.label}</Link>
                  <span aria-hidden>/</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
