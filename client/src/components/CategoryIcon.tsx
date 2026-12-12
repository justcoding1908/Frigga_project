import type { Category } from '../api/types';

/** One simple line drawing per category, on a 24×24 grid. */
const PATHS: Record<Category, string> = {
  music: 'M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  sports: 'M8 4h8v5a4 4 0 0 1-8 0z M8 6H5c0 2.500 1 4 3.500 4 M16 6h3c0 2.500-1 4-3.500 4 M12 13v7 M8 20h8',
  food: 'M6 3v8a2 2 0 0 0 4 0V3 M8 3v18 M17 21V3c-2 1.500-3 4-3 8h3',
  arts: 'M12 3a9 9 0 0 0 0 18c2 0 2-2 1-3s0-3 2-3h3c2 0 3-1 3-3 0-5-4-9-9-9z M7.500 11h.01 M10 7h.01 M15 7.500h.01',
  dance: 'M13 4a2 2 0 1 0-4 0 2 2 0 0 0 4 0z M11 8l-1 6-3 7 M10 14l5 3 1 4 M5 11l6-3 4 3 4-2',
  books: 'M12 6c-2-2-6-2-9-1v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1z M12 6v14',
  community: 'M12 8a3 3 0 1 0-6 0 3 3 0 0 0 6 0z M3 20a6 6 0 0 1 12 0 M16 5a3 3 0 0 1 0 6 M17 14a6 6 0 0 1 4 6',
  education: 'M2 9l10-5 10 5-10 5z M6 11v5c3 3 9 3 12 0v-5 M22 9v6',
  market: 'M5 8h14l-1 13H6z M9 10V6a3 3 0 0 1 6 0v4',
  other: 'M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100-5.400-2.900-5.400 2.900 1-6.100-4.400-4.300 6.100-.9z',
};

export function CategoryIcon({ category }: { category: string }) {
  return (
    <svg
      className="category-icon"
      data-category={category}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[category as Category] ?? PATHS.other} />
    </svg>
  );
}
