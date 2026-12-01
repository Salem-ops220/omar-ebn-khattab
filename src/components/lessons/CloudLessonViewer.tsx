import { useState, useEffect } from 'react';
import { BookOpen, AlertCircle } from 'lucide-react';
import LessonWorkspace from './LessonWorkspace';
import { fetchLessonBySlugFromSupabase } from '@/lib/supabase';
import type { Lesson } from '@/types';

function renderSimpleMarkdown(markdown: string) {
  const blocks = markdown.split(/\n{2,}/).filter((b) => b.trim().length > 0);
  return blocks.map((block, index) => {
    const trimmed = block.trim();
    if (trimmed === '---') {
      return <hr key={index} className="my-6 border-siraj-sage" />;
    }
    if (trimmed.startsWith('### ')) {
      return <h3 key={index}>{trimmed.slice(4)}</h3>;
    }
    if (trimmed.startsWith('## ')) {
      return <h2 key={index}>{trimmed.slice(3)}</h2>;
    }
    if (trimmed.startsWith('> ')) {
      return <blockquote key={index}>{trimmed.slice(2)}</blockquote>;
    }
    if (trimmed.startsWith('- ')) {
      const items = trimmed
        .split('\n')
        .map((line) => line.replace(/^-\s*/, '').trim())
        .filter(Boolean);
      return (
        <ul key={index}>
          {items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      );
    }
    return <p key={index}>{trimmed}</p>;
  });
}

export default function CloudLessonViewer() {
  const [lesson, setLesson] = useState<(Lesson & { bodyMarkdown: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('slug') || '';
    if (!slug) {
      setError('لم يتم تحديد رابط الدرس المطلوب.');
      setLoading(false);
      return;
    }

    fetchLessonBySlugFromSupabase(slug)
      .then((found) => {
        if (!found) {
          setError('لم يتم العثور على هذا الدرس في قاعدة بيانات Supabase أو أنه ما زال مسودة مخفية.');
        } else {
          setLesson(found);
        }
      })
      .catch(() => {
        setError('تعذّر تحميل الدرس من قاعدة البيانات.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center space-y-3">
        <BookOpen className="w-10 h-10 text-siraj-emerald mx-auto animate-pulse" />
        <p className="text-base font-bold text-siraj-emerald">جاري تحميل الدرس من سحابة المدرسة...</p>
      </div>
    );
  }

  if (error || !lesson) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="card-surface p-8 bg-white text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-amber-600 mx-auto" />
          <h1 className="text-2xl font-extrabold text-siraj-emerald">تعذّر فتح الدرس</h1>
          <p className="text-sm text-siraj-muted">{error}</p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <a href="/courses" className="btn-primary text-sm py-2.5 px-5">
              تصفّح المسارات التعليمية
            </a>
            <a href="/admin" className="btn-secondary text-sm py-2.5 px-5">
              العودة إلى لوحة الإدارة
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {lesson.reviewStatus !== 'approved' && (
        <div className="bg-amber-50 border-b-2 border-amber-300 text-amber-950 py-3.5 px-4">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5 font-bold">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-600 shrink-0" />
              <span>
                {lesson.reviewNotice ||
                  'هذا الدرس في مرحلة التجربة وينتظر المراجعة العلمية قبل النشر الرسمي.'}
              </span>
            </div>
            <a
              href="/editorial-policy"
              className="text-xs font-extrabold text-siraj-emerald underline shrink-0"
            >
              الاطّلاع على السياسة العلمية ←
            </a>
          </div>
        </div>
      )}

      <section className="bg-siraj-emerald text-white py-10 sm:py-14 border-b border-siraj-gold/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <nav className="text-xs text-siraj-sage flex items-center gap-2 flex-wrap">
            <a href="/" className="hover:text-siraj-gold">
              الرئيسية
            </a>
            <span>/</span>
            <a href="/courses" className="hover:text-siraj-gold">
              المسارات التعليمية
            </a>
            <span>/</span>
            <a href={`/courses/${lesson.categorySlug}`} className="hover:text-siraj-gold">
              {lesson.category}
            </a>
            <span>/</span>
            <span className="text-siraj-gold font-bold">{lesson.titleAr}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-siraj-gold text-siraj-emerald-dark text-xs font-extrabold">
              {lesson.category} • {lesson.module}
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 text-siraj-sage text-xs font-semibold">
              المستوى: {lesson.difficulty}
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 text-siraj-sage text-xs font-semibold">
              وقت القراءة التقديري: {lesson.durationMinutes} دقائق
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-tight">
            {lesson.titleAr}
          </h1>
          <p className="text-base sm:text-lg text-siraj-sage/95 max-w-3xl leading-relaxed">
            {lesson.description}
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <LessonWorkspace lesson={lesson} previousLesson={null} nextLesson={null}>
          {renderSimpleMarkdown(lesson.bodyMarkdown)}
        </LessonWorkspace>
      </div>
    </div>
  );
}
