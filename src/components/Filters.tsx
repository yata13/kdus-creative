import type { Category } from '../categories';
import { availableCategories } from '../data';
import { reducedMotion } from '../lib/motion';

export type Filter = 'all' | Category;

/** One row of chips. It scrolls sideways on small screens. */
export function Filters({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  const chips: { id: Filter; label: string; lang: string }[] = [
    { id: 'all', label: 'All', lang: 'en' },
    ...availableCategories.map((c) => ({ id: c.id as Filter, label: c.label, lang: c.lang })),
  ];
  return (
    <div className="filters" role="group" aria-label="Show by type">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="chip"
          aria-pressed={value === c.id}
          onClick={(e) => {
            onChange(c.id);
            // slide the chosen chip to the middle, so the next one is easy to reach
            e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
          }}
        >
          <span lang={c.lang}>{c.label}</span>
        </button>
      ))}
    </div>
  );
}
