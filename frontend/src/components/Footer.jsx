export default function Footer({ onInfo }) {
  const year = new Date().getFullYear();

  const links = [
    { label: 'Privacy Policy', message: 'Privacy Policy: ShelfLife stores only the data needed to manage your pantry and reminders. This demo does not share personal data with third parties.' },
    { label: 'Terms of Service', message: 'Terms of Service: ShelfLife is provided as-is for pantry tracking. Use responsibly and verify important expiry/safety decisions.' },
    { label: 'Contact', message: 'Contact: For support or feedback, reach us at support@shelflife.app.' },
  ];

  return (
    <footer className="mt-12 w-full border-t border-slate-200 bg-white">
      <div className="flex w-full flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
        <p className="text-center sm:text-left">
          © {year} ShelfLife Inc. All rights reserved.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:justify-end">
          {links.map((link) => (
            <button
              key={link.label}
              type="button"
              onClick={() => onInfo?.(link.message)}
              className="transition hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
            >
              {link.label}
            </button>
          ))}
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            v1.0
          </span>
        </div>
      </div>
    </footer>
  );
}
