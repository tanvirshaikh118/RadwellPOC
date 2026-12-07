import type { Condition } from '@parts/contracts';

const STYLE: Record<Condition, { label: string; cls: string }> = {
  NEW: { label: 'New', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  NEW_SURPLUS: { label: 'Surplus', cls: 'bg-sky-50 text-sky-700 ring-sky-200' },
  REFURBISHED: { label: 'Refurbished', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
};

export function ConditionBadges({ conditions }: { conditions: Condition[] }) {
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Available conditions">
      {conditions.map((c) => (
        <li key={c} className={`rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STYLE[c].cls}`}>
          {STYLE[c].label}
        </li>
      ))}
    </ul>
  );
}
