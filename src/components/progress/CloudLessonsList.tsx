import { useState, useEffect } from 'react';
import { Sparkles, ArrowLeft } from 'lucide-react';
import { fetchLessonsFromSupabase, getSupabaseCredentials } from '@/lib/supabase';
import type { Lesson } from '@/types';

interface CloudLessonsListProps {
  courseSlug: string;
  staticLessonSlugs: string[];
}

export default function CloudLessonsList({
  courseSlug,
  staticLessonSlugs,
}: CloudLessonsListProps) {
  const [cloudLessons, setCloudLessons] = useState<(Lesson & { bodyMarkdown: string })[]>([]);

  useEffect(() => {
    const { isConfigured } = getSupabaseCredentials();
    if (!isConfigured) return;

    fetchLessonsFromSupabase(courseSlug).then((rows) => {
      const visible = rows.filter(
        (l) =>
          !staticLessonSlugs.includes(l.slug) &&
          ((l.reviewStatus === 'approved' && l.published) || l.isPreviewDemo)
      );
      setCloudLessons(visible);
    });
  }, [courseSlug, staticLessonSlugs]);

  if (cloudLessons.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-siraj-gold-dark" />
        <h3 className="text-lg font-extrabold text-siraj-emerald">
          دروس إضافية منشورة حديثاً في هذا المسار ({cloudLessons.length})
        </h3>
      </div>

      {cloudLessons.map((lesson) => (
        <div
          key={lesson.slug}
          className="card-surface card-surface-hover p-6 bg-white border-2 border-siraj-emerald/30 flex flex-col md:flex-row md:items-center justify-between gap-6"
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge-emerald">
                {lesson.reviewStatus === 'approved' ? 'درس معتمد' : 'نسخة تجريبية'}
              </span>
              <span className="badge-gold">{lesson.module}</span>
              <span className="text-xs text-siraj-muted">
                {lesson.durationMinutes} دقائق قراءة
              </span>
            </div>
            <h4 className="text-xl sm:text-2xl font-extrabold text-siraj-emerald">
              <a href={`/learn/view?slug=${lesson.slug}`} className="hover:underline">
                {lesson.titleAr}
              </a>
            </h4>
            <p className="text-sm sm:text-base text-siraj-text leading-relaxed max-w-2xl">
              {lesson.description}
            </p>
          </div>

          <a
            href={`/learn/view?slug=${lesson.slug}`}
            className="btn-primary w-full md:w-auto text-sm py-3 px-6 shrink-0"
          >
            <span>ابدأ الدرس</span>
            <ArrowLeft className="w-4 h-4" />
          </a>
        </div>
      ))}
    </div>
  );
}
