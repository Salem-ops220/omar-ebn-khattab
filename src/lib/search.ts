/**
 * Normalizes Arabic text for search by:
 * - Removing tashkeel (diacritics) and tatweel (kashida)
 * - Unifying hamza/alef variations (أ إ آ ٱ -> ا)
 * - Unifying taa marbuta (ة -> ه) and alef maqsura (ى -> ي)
 * - Trimming and collapsing whitespace
 */
export function normalizeArabicText(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '') // Strip Arabic diacritics / tashkeel
    .replace(/\u0640/g, '') // Strip tatweel (kashida)
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SearchableItem {
  id: string;
  slug?: string;
  titleAr: string;
  category: string;
  categorySlug: string;
  summary: string;
  keywords: string[];
  status: 'available' | 'preview' | 'coming_soon';
  durationMinutes: number;
}

export function searchEducationalItems(
  items: SearchableItem[],
  query: string,
  categoryFilter?: string
): SearchableItem[] {
  const normalizedQuery = normalizeArabicText(query);

  return items.filter((item) => {
    if (categoryFilter && categoryFilter !== 'all' && item.categorySlug !== categoryFilter) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const haystack = normalizeArabicText(
      [item.titleAr, item.category, item.summary, ...(item.keywords || [])].join(' ')
    );

    const queryTokens = normalizedQuery.split(' ').filter(Boolean);
    return queryTokens.every((token) => haystack.includes(token));
  });
}
