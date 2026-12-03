import { HistoryIcon, PackageIcon } from './icons.jsx';

const VIEWS = [
  { id: 'active', label: 'Active pantry', icon: PackageIcon },
  { id: 'history', label: 'History', icon: HistoryIcon },
];

export default function ViewToggle({ view, onChange }) {
  return (
    <div
      role="group"
      aria-label="Choose pantry view"
      className="inline-flex rounded-xl border border-stone-200 bg-white p-1 shadow-sm"
    >
      {VIEWS.map(({ id, label, icon: Icon }) => {
        const isActive = view === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={isActive}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              isActive
                ? 'bg-stone-900 text-white shadow-sm'
                : 'text-stone-500 hover:bg-stone-100 hover:text-stone-800'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
