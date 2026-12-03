export default function Pagination({ page, totalPages, onPageChange, disabled }) {
  if (!totalPages || totalPages <= 1) return null;

  return (
    <nav className="mt-5 flex flex-wrap items-center justify-between gap-2 sm:gap-3" aria-label="Pagination">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={disabled || page <= 1}
        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-45 disabled:cursor-not-allowed transition"
      >
        Previous
      </button>
      <p className="text-xs text-stone-500">
        Page <span className="font-semibold text-stone-700">{page}</span> of{' '}
        <span className="font-semibold text-stone-700">{totalPages}</span>
      </p>
      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={disabled || page >= totalPages}
        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-45 disabled:cursor-not-allowed transition"
      >
        Next
      </button>
    </nav>
  );
}
