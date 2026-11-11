import { useEffect, useState } from 'react';
import { CheckCircle2, ArrowLeft, Award, BookOpen } from 'lucide-react';
import { loadProgress } from '@/lib/progress';

interface CourseProgressHeaderProps {
  courseSlug: string;
  availableLessonSlugs: string[];
  firstAvailableSlug?: string;
}

export default function CourseProgressHeader({
  courseSlug,
  availableLessonSlugs,
  firstAvailableSlug,
}: CourseProgressHeaderProps) {
  const [completedInCourse, setCompletedInCourse] = useState<string[]>([]);
  const [bestQuizScore, setBestQuizScore] = useState<{ score: number; total: number } | null>(null);

  useEffect(() => {
    const sync = () => {
      const progress = loadProgress();
      const completed = availableLessonSlugs.filter((slug) =>
        progress.completedLessons.includes(slug)
      );
      setCompletedInCourse(completed);

      if (firstAvailableSlug && progress.quizResults[firstAvailableSlug]) {
        const q = progress.quizResults[firstAvailableSlug];
        setBestQuizScore({ score: q.bestScore, total: q.total });
      }
    };
    sync();
    window.addEventListener('siraj:progress-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('siraj:progress-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, [courseSlug, availableLessonSlugs, firstAvailableSlug]);

  const totalAvailable = availableLessonSlugs.length;
  const completedCount = completedInCourse.length;
  const percentage =
    totalAvailable > 0 ? Math.round((completedCount / totalAvailable) * 100) : 0;

  return (
    <div className="card-surface p-6 bg-white border border-siraj-sage flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div className="space-y-2 flex-1">
        <div className="flex items-center justify-between text-sm">
          <span className="font-bold text-siraj-emerald flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-siraj-gold-dark" />
            تقدّمك في الدروس المتاحة حالياً
          </span>
          <span className="font-extrabold text-siraj-emerald">
            {completedCount} من {totalAvailable} ({percentage}%)
          </span>
        </div>

        <div className="w-full h-3 rounded-full bg-siraj-sage overflow-hidden">
          <div
            className="h-full bg-gradient-to-l from-siraj-emerald to-siraj-gold transition-all duration-500"
            style={{ width: `${percentage}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-siraj-muted pt-1">
          <span>يُحفظ التقدّم تلقائياً على متصفحك</span>
          {bestQuizScore && (
            <span className="inline-flex items-center gap-1 font-bold text-siraj-emerald-dark bg-siraj-gold-light px-2.5 py-0.5 rounded-full">
              <Award className="w-3.5 h-3.5 text-siraj-gold-dark" />
              أفضل نتيجة اختبار: {bestQuizScore.score}/{bestQuizScore.total}
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0">
        {firstAvailableSlug ? (
          <a
            href={`/learn/${firstAvailableSlug}`}
            className="btn-primary w-full md:w-auto text-sm py-3 px-6"
          >
            <span>{completedCount > 0 ? 'مراجعة الدرس المتاح' : 'ابدأ الدرس الأوّل الآن'}</span>
            <ArrowLeft className="w-4 h-4" />
          </a>
        ) : (
          <span className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-siraj-sage/60 text-siraj-muted text-sm font-bold">
            <BookOpen className="w-4 h-4" />
            دروس هذا المسار قيد الإعداد والمراجعة
          </span>
        )}
      </div>
    </div>
  );
}
