import { CATEGORIES } from '../constants.js';

const OPTIONS = ['All', ...CATEGORIES];

export default function CategoryFilter({ value, onChange }) {
  return (
    <div
      role="group"
      aria-label="Filter by category"
      className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
    >
      {OPTIONS.map((category) => {
        const isActive = value === category;
        return (
          <button
            key={category}
            type="button"
            onClick={() => onChange(category)}
            aria-pressed={isActive}
            className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              isActive
                ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900'
            }`}
          >
            {category}
          </button>
        );
      })}
    </div>
  );
}
