export const CATEGORIES = [
  'Produce',
  'Dairy',
  'Grains',
  'Proteins',
  'Beverages',
  'Other',
];

export const UNITS = [
  'pcs',
  'kg',
  'g',
  'L',
  'ml',
  'pack',
  'box',
  'can',
  'bottle',
  'bag',
  'loaf',
  'tub',
  'carton',
];

export const URGENCY = {
  expired: {
    label: 'Expired',
    border: 'border-l-red-500',
    badge: 'bg-red-50 text-red-700 ring-red-200',
    dot: 'bg-red-500',
    icon: 'text-red-600',
  },
  expiring_soon: {
    label: 'Expiring soon',
    border: 'border-l-amber-500',
    badge: 'bg-amber-50 text-amber-800 ring-amber-200',
    dot: 'bg-amber-500',
    icon: 'text-amber-600',
  },
  fresh: {
    label: 'Fresh',
    border: 'border-l-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
    icon: 'text-emerald-600',
  },
  archived: {
    label: 'Archived',
    border: 'border-l-stone-300',
    badge: 'bg-stone-100 text-stone-600 ring-stone-200',
    dot: 'bg-stone-400',
    icon: 'text-stone-500',
  },
};
