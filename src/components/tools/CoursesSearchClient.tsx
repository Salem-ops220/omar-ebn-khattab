import { useState, useMemo } from 'react';
import { Search, X, Clock, ArrowLeft, BookOpen } from 'lucide-react';
import { searchEducationalItems, type SearchableItem } from '@/lib/search';

interface CoursesSearchClientProps {
  items: SearchableItem[];
}

export default function CoursesSearchClient({ items }: CoursesSearchClientProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const isFiltering = query.trim().length > 0 || categoryFilter !== 'all';

  const results = useMemo(() => {
    if (!isFiltering) return [];
    return searchEducationalItems(items, query, categoryFilter);
  }, [items, query, categoryFilter, isFiltering]);

  return (
    <div className="card-surface p-5 sm:p-6 bg-white space-y-4">
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-siraj-emerald absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن درس أو موضوع (مثال: الوضوء، الدلك، الفاتحة، الصبر، السيرة)..."
            className="w-full pr-12 pl-10 py-3 rounded-full border border-siraj-sage bg-siraj-cream/50 text-sm sm:text-base text-siraj-text placeholder-siraj-muted focus:border-siraj-emerald focus:bg-white focus:outline-none transition-colors"
            aria-label="ابحث في الدروس والمسارات"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-siraj-muted hover:bg-siraj-sage/60 hover:text-siraj-text"
              aria-label="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {[
            { slug: 'all', label: 'الكل' },
            { slug: 'maliki-fiqh', label: 'الفقه المالكي' },
            { slug: 'quran-tafsir', label: 'القرآن وترتيله' },
            { slug: 'seerah', label: 'السيرة' },
            { slug: 'akhlaq-tazkiyah', label: 'الأخلاق' },
          ].map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setCategoryFilter(cat.slug)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                categoryFilter === cat.slug
                  ? 'bg-siraj-emerald text-white shadow-sm'
                  : 'bg-siraj-cream text-siraj-text hover:bg-siraj-sage'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {isFiltering && (
        <div className="pt-3 border-t border-siraj-sage space-y-3">
          <div className="flex items-center justify-between text-xs text-siraj-muted">
            <span>نتائج البحث المطابقة: {results.length}</span>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategoryFilter('all');
              }}
              className="font-bold text-siraj-emerald hover:underline"
            >
              إعادة عرض جميع المسارات
            </button>
          </div>

          {results.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-siraj-muted mx-auto opacity-60" />
              <p className="text-sm font-bold text-siraj-text">
                لم يتم العثور على دروس مطابقة لبحثك
              </p>
              <p className="text-xs text-siraj-muted">
                جرّب كلمات مثل «الوضوء»، «الفقه المالكي»، «سورة الفاتحة»، أو «الأخلاق».
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {results.map((item) => {
                const isAvailable = item.status === 'available' || item.status === 'preview';
                const href =
                  isAvailable && item.slug
                    ? `/learn/${item.slug}`
                    : `/courses/${item.categorySlug}`;
                return (
                  <a
                    key={item.id}
                    href={href}
                    className="p-4 rounded-xl border border-siraj-sage hover:border-siraj-gold bg-siraj-cream/30 hover:bg-siraj-cream transition-all flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-siraj-emerald bg-siraj-sage px-2 py-0.5 rounded-full">
                          {item.category}
                        </span>
                        {isAvailable ? (
                          <span className="text-[11px] font-bold text-siraj-emerald-dark bg-siraj-gold-light px-2 py-0.5 rounded-full">
                            متاح الآن
                          </span>
                        ) : (
                          <span className="text-[11px] text-siraj-muted bg-white border border-siraj-sage px-2 py-0.5 rounded-full">
                            قريبًا
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-siraj-emerald">
                        {item.titleAr}
                      </h3>
                      <p className="text-xs text-siraj-muted line-clamp-2">{item.summary}</p>
                    </div>
                    <div className="flex flex-col items-end justify-between shrink-0 gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] text-siraj-muted">
                        <Clock className="w-3 h-3" />
                        {item.durationMinutes} د
                      </span>
                      <ArrowLeft className="w-4 h-4 text-siraj-emerald" />
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
