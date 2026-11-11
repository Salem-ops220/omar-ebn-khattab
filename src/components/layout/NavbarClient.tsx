import { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Menu,
  X,
  BookOpen,
  CheckCircle2,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import { searchEducationalItems, type SearchableItem } from '@/lib/search';
import { loadProgress } from '@/lib/progress';

interface NavbarClientProps {
  currentPath: string;
  searchableItems: SearchableItem[];
}

export default function NavbarClient({ currentPath, searchableItems }: NavbarClientProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [completedCount, setCompletedCount] = useState(0);

  useEffect(() => {
    const updateCounts = () => {
      const progress = loadProgress();
      setCompletedCount(progress.completedLessons.length);
    };
    updateCounts();
    window.addEventListener('siraj:progress-updated', updateCounts);
    window.addEventListener('storage', updateCounts);
    return () => {
      window.removeEventListener('siraj:progress-updated', updateCounts);
      window.removeEventListener('storage', updateCounts);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filteredResults = useMemo(() => {
    return searchEducationalItems(searchableItems, query, categoryFilter);
  }, [searchableItems, query, categoryFilter]);

  const navLinks = [
    { href: '/', label: 'الرئيسية' },
    { href: '/courses', label: 'المسارات التعليمية' },
    { href: '/learn/maliki-wudu-obligations', label: 'الدرس الأوّل' },
    { href: '/tools', label: 'أدوات التعلّم' },
    { href: '/dashboard', label: 'لوحة التقدّم' },
    { href: '/about', label: 'عن سراج' },
  ];

  const isActive = (href: string) => {
    if (href === '/') return currentPath === '/';
    return currentPath.startsWith(href);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-siraj-cream/95 backdrop-blur-md border-b border-siraj-sage">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <a
            href="/"
            className="flex items-center gap-3 group focus:outline-none focus:ring-2 focus:ring-siraj-gold rounded-xl p-1"
            aria-label="سراج - الصفحة الرئيسية"
          >
            <img
              src="/brand/siraj-logo.jpg"
              alt="شعار منصة سراج"
              className="w-12 h-12 rounded-xl object-cover border border-siraj-gold/30 shadow-sm group-hover:scale-105 transition-transform"
              width={48}
              height={48}
            />
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-siraj-emerald">
                  سِراج
                </span>
                <span className="text-xs font-semibold tracking-widest text-siraj-gold uppercase">
                  SIRAJ
                </span>
              </div>
              <span className="text-xs text-siraj-muted hidden sm:inline">
                علمٌ ينفع، وأثرٌ يبقى
              </span>
            </div>
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="التنقل الرئيسي">
            {navLinks.map((link) => {
              const active = isActive(link.href);
              return (
                <a
                  key={link.href}
                  href={link.href}
                  className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-siraj-emerald text-white shadow-sm'
                      : 'text-siraj-text hover:bg-siraj-sage/70 hover:text-siraj-emerald'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          {/* Actions: Search + Progress Pill + Start CTA */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-siraj-sage text-siraj-text hover:border-siraj-emerald hover:text-siraj-emerald text-sm font-medium transition-all shadow-sm"
              aria-label="ابحث في الدروس والمسارات"
            >
              <Search className="w-4 h-4 text-siraj-emerald" />
              <span className="hidden sm:inline">ابحث في الدروس...</span>
              <kbd className="hidden md:inline-block text-[11px] bg-siraj-cream px-1.5 py-0.5 rounded border border-siraj-sage text-siraj-muted">
                Ctrl+K
              </kbd>
            </button>

            <a
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-siraj-sage/70 hover:bg-siraj-sage text-siraj-emerald text-xs font-bold transition-colors"
              title="الدروس المكتملة محفوظة محلياً"
            >
              <CheckCircle2 className="w-4 h-4 text-siraj-gold-dark" />
              <span>{completedCount} مكتمل</span>
            </a>

            <a
              href="/learn/maliki-wudu-obligations"
              className="hidden md:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-siraj-emerald text-white hover:bg-siraj-emerald-light text-sm font-semibold shadow-sm transition-all"
            >
              <span>ابدأ التعلّم</span>
              <ArrowLeft className="w-4 h-4" />
            </a>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2.5 rounded-xl bg-white border border-siraj-sage text-siraj-emerald hover:bg-siraj-sage/50 focus:outline-none focus:ring-2 focus:ring-siraj-gold"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-siraj-sage bg-white px-4 pt-3 pb-6 shadow-lg">
            <nav className="flex flex-col space-y-1.5" aria-label="قائمة الجوال">
              {navLinks.map((link) => {
                const active = isActive(link.href);
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`px-4 py-3 rounded-xl text-base font-semibold flex items-center justify-between ${
                      active
                        ? 'bg-siraj-emerald text-white'
                        : 'text-siraj-text hover:bg-siraj-sage/50'
                    }`}
                  >
                    <span>{link.label}</span>
                    <ArrowLeft className="w-4 h-4 opacity-70" />
                  </a>
                );
              })}
              <a
                href="/editorial-policy"
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-3 rounded-xl text-base font-semibold text-siraj-muted hover:bg-siraj-sage/50 flex items-center justify-between"
              >
                <span>السياسة العلمية والتحريرية</span>
                <ArrowLeft className="w-4 h-4 opacity-70" />
              </a>
            </nav>
            <div className="mt-4 pt-4 border-t border-siraj-sage flex items-center justify-between gap-3">
              <a
                href="/learn/maliki-wudu-obligations"
                className="btn-primary w-full text-sm py-3"
              >
                <span>ابدأ التعلّم الآن</span>
                <ArrowLeft className="w-4 h-4" />
              </a>
            </div>
          </div>
        )}
      </header>

      {/* Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-siraj-emerald-dark/60 backdrop-blur-sm p-4 pt-16 sm:pt-24"
          role="dialog"
          aria-modal="true"
          aria-label="البحث في دروس سراج"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-siraj-sage shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-siraj-sage flex items-center gap-3 bg-siraj-cream/60">
              <Search className="w-5 h-5 text-siraj-emerald shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث عن درس، موضوع، أو مفهوم (مثال: الوضوء، الدلك، الفاتحة، الصبر)..."
                className="w-full bg-transparent text-siraj-text placeholder-siraj-muted text-base focus:outline-none"
                autoFocus
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs text-siraj-muted hover:text-siraj-emerald px-2 py-1 rounded"
                >
                  مسح
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1.5 rounded-lg text-siraj-muted hover:bg-siraj-sage/60 hover:text-siraj-text"
                aria-label="إغلاق نافذة البحث"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category filter pills */}
            <div className="px-4 py-2.5 bg-white border-b border-siraj-sage flex items-center gap-2 overflow-x-auto">
              {[
                { slug: 'all', label: 'الكل' },
                { slug: 'maliki-fiqh', label: 'الفقه المالكي' },
                { slug: 'quran-tafsir', label: 'القرآن وتفسيره' },
                { slug: 'seerah', label: 'السيرة النبوية' },
                { slug: 'akhlaq-tazkiyah', label: 'الأخلاق والتزكية' },
              ].map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => setCategoryFilter(cat.slug)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                    categoryFilter === cat.slug
                      ? 'bg-siraj-emerald text-white'
                      : 'bg-siraj-cream text-siraj-text hover:bg-siraj-sage'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Results list */}
            <div className="max-h-96 overflow-y-auto p-4 space-y-2.5">
              {filteredResults.length === 0 ? (
                <div className="text-center py-10 px-4">
                  <BookOpen className="w-10 h-10 text-siraj-muted mx-auto mb-3 opacity-60" />
                  <p className="text-base font-bold text-siraj-text">
                    لم يتم العثور على نتائج مطابقة لبحثك
                  </p>
                  <p className="text-sm text-siraj-muted mt-1">
                    جرّب البحث بكلمات أعمّ مثل «الوضوء»، «الفقه المالكي»، «سورة الفاتحة»، أو «الأخلاق».
                  </p>
                </div>
              ) : (
                filteredResults.map((item) => {
                  const isAvailable = item.status === 'available' || item.status === 'preview';
                  const targetHref = isAvailable && item.slug
                    ? `/learn/${item.slug}`
                    : `/courses/${item.categorySlug}`;

                  return (
                    <a
                      key={item.id}
                      href={targetHref}
                      onClick={() => setSearchOpen(false)}
                      className="block p-3.5 rounded-xl border border-siraj-sage hover:border-siraj-gold bg-siraj-cream/30 hover:bg-siraj-cream transition-all"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-xs font-bold text-siraj-emerald bg-siraj-sage px-2.5 py-0.5 rounded-full">
                              {item.category}
                            </span>
                            {isAvailable ? (
                              <span className="text-xs font-bold text-siraj-emerald-dark bg-siraj-gold-light border border-siraj-gold/40 px-2.5 py-0.5 rounded-full">
                                متاح للتعلّم الآن
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-siraj-muted bg-white border border-siraj-sage px-2.5 py-0.5 rounded-full">
                                قريبًا
                              </span>
                            )}
                          </div>
                          <h4 className="text-base font-bold text-siraj-text">{item.titleAr}</h4>
                          <p className="text-xs text-siraj-muted mt-1 line-clamp-2">
                            {item.summary}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-siraj-muted shrink-0">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{item.durationMinutes} د</span>
                        </div>
                      </div>
                    </a>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 bg-siraj-cream border-t border-siraj-sage flex items-center justify-between text-xs text-siraj-muted">
              <span>يدعم البحثُ العربيةَ مع تجاهل التشكيل واختلاف الهمزات تلقائياً</span>
              <a
                href="/courses"
                onClick={() => setSearchOpen(false)}
                className="font-bold text-siraj-emerald hover:underline"
              >
                عرض جميع المسارات
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
