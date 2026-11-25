import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  BookOpen,
  Award,
  Bookmark,
  Download,
  Upload,
  Trash2,
  ArrowLeft,
  AlertTriangle,
  FileText,
  Compass,
  Clock,
} from 'lucide-react';
import type { CourseCategory, UserLearningProgress } from '@/types';
import {
  loadProgress,
  exportProgressAsJson,
  importProgressFromJson,
  clearAllProgress,
  toggleLessonBookmark,
} from '@/lib/progress';

interface DashboardClientProps {
  courses: CourseCategory[];
}

export default function DashboardClient({ courses }: DashboardClientProps) {
  const [progress, setProgress] = useState<UserLearningProgress | null>(null);
  const [importMessage, setImportMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => setProgress(loadProgress());
    sync();
    window.addEventListener('siraj:progress-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('siraj:progress-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  if (!progress) {
    return (
      <div className="card-surface p-8 text-center text-siraj-muted">
        جاري تحميل بيانات التقدّم المحلّي...
      </div>
    );
  }

  // Build lesson lookup map from courses
  const lessonMap = new Map<
    string,
    { titleAr: string; categoryTitle: string; categorySlug: string; durationMinutes: number }
  >();
  for (const course of courses) {
    for (const lesson of course.lessons) {
      const key = lesson.slug || lesson.id;
      lessonMap.set(key, {
        titleAr: lesson.titleAr,
        categoryTitle: course.titleAr,
        categorySlug: course.slug,
        durationMinutes: lesson.durationMinutes,
      });
    }
  }

  const quizEntries = Object.entries(progress.quizResults);
  const noteEntries = Object.entries(progress.lessonNotes).filter(
    ([, val]) => val && val.content.trim().length > 0
  );

  const handleExportJson = () => {
    const json = exportProgressAsJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `omar-school-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const result = importProgressFromJson(content);
      if (result.success && result.progress) {
        setProgress(result.progress);
        setImportMessage({
          type: 'success',
          text: 'تم استيراد بيانات التقدّم بنجاح وتحديث لوحة المتابعة.',
        });
      } else {
        setImportMessage({
          type: 'error',
          text: result.error || 'تعذّر استيراد الملف.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetProgress = () => {
    if (
      window.confirm(
        'هل أنت متأكد من مسح جميع بيانات التقدّم والملاحظات المحفوظة محلياً على هذا المتصفح؟'
      )
    ) {
      const fresh = clearAllProgress();
      setProgress(fresh);
      setImportMessage({
        type: 'success',
        text: 'تمت إعادة ضبط سجلّ التقدّم المحلّي.',
      });
    }
  };

  return (
    <div className="space-y-8" data-testid="dashboard-client">
      {/* LocalStorage Transparency Notice */}
      <div className="p-4 sm:p-5 rounded-2xl bg-siraj-gold-light/70 border border-siraj-gold/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-siraj-gold-dark shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-siraj-emerald-dark leading-relaxed">
            <strong>حول حفظ التقدّم بدون حساب: </strong>
            حرصاً على خصوصيتك، يُحفظ تقدّمك ونتائج اختباراتك وملاحظاتك محلياً على متصفحك فقط (
            <code>localStorage</code>). تنبيه: مسح بيانات المتصفح قد يؤدي إلى فقدان هذا السجلّ، لذا يمكنك دائماً تصدير نسخة احتياطية بملف JSON واستعادتها متى شئت.
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            data-testid="export-progress-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-siraj-emerald text-white hover:bg-siraj-emerald-light text-xs font-bold shadow-sm transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-testid="import-progress-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-siraj-emerald/30 text-siraj-emerald hover:bg-siraj-sage/50 text-xs font-bold transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>استيراد JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {importMessage && (
        <div
          className={`p-4 rounded-xl border text-sm font-bold ${
            importMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-red-50 border-red-300 text-red-900'
          }`}
          role="status"
        >
          {importMessage.text}
        </div>
      )}

      {/* Real Summary Metrics (Never fabricated) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5 bg-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-siraj-muted">الدروس المكتملة</span>
            <CheckCircle2 className="w-5 h-5 text-siraj-emerald" />
          </div>
          <p
            className="text-3xl font-extrabold text-siraj-emerald"
            data-testid="completed-lessons-count"
          >
            {progress.completedLessons.length}
          </p>
          <p className="text-xs text-siraj-muted mt-1">درس أتممت قراءته ومراجعته</p>
        </div>

        <div className="card-surface p-5 bg-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-siraj-muted">المسارات التي بدأتها</span>
            <Compass className="w-5 h-5 text-siraj-gold-dark" />
          </div>
          <p
            className="text-3xl font-extrabold text-siraj-emerald"
            data-testid="started-courses-count"
          >
            {progress.startedCourses.length}
          </p>
          <p className="text-xs text-siraj-muted mt-1">من أصل {courses.length} مسارات تعليمية</p>
        </div>

        <div className="card-surface p-5 bg-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-siraj-muted">الاختبارات المجتازة</span>
            <Award className="w-5 h-5 text-siraj-gold-dark" />
          </div>
          <p className="text-3xl font-extrabold text-siraj-emerald" data-testid="quiz-count">
            {quizEntries.length}
          </p>
          <p className="text-xs text-siraj-muted mt-1">اختبار معرفي مسجّل</p>
        </div>

        <div className="card-surface p-5 bg-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-siraj-muted">الدروس المحفوظة</span>
            <Bookmark className="w-5 h-5 text-siraj-emerald" />
          </div>
          <p
            className="text-3xl font-extrabold text-siraj-emerald"
            data-testid="bookmarked-lessons-count"
          >
            {progress.bookmarkedLessons.length}
          </p>
          <p className="text-xs text-siraj-muted mt-1">في قائمة المراجعة المفضلة</p>
        </div>
      </div>

      {/* Continue Learning Banner */}
      <div className="card-surface p-6 sm:p-8 bg-gradient-to-l from-siraj-emerald to-siraj-emerald-light text-white">
        {progress.lastOpenedLesson ? (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-siraj-gold text-xs font-bold">
                <Clock className="w-3.5 h-3.5" />
                أكمل من حيث توقفت
              </span>
              <h2 className="text-2xl font-extrabold text-white">
                {progress.lastOpenedLesson.titleAr}
              </h2>
              <p className="text-sm text-siraj-sage">
                آخر زيارة:{' '}
                {new Date(progress.lastOpenedLesson.openedAt).toLocaleDateString('ar-TN', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </p>
            </div>
            <a
              href={`/learn/${progress.lastOpenedLesson.slug}`}
              data-testid="continue-last-lesson-link"
              className="btn-gold text-sm py-3 px-6 shrink-0"
            >
              <span>متابعة الدرس الآن</span>
              <ArrowLeft className="w-4 h-4" />
            </a>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-siraj-gold text-xs font-bold">
                بداية الرحلة التعليمية
              </span>
              <h2 className="text-2xl font-extrabold text-white">
                لم تبدأ أيّ درس بعد — ابدأ الآن بدرس فرائض الوضوء السبعة
              </h2>
              <p className="text-sm text-siraj-sage">
                درس تفاعلي ميسّر في 5 دقائق مع ملخّص بصري واختبار من 6 أسئلة.
              </p>
            </div>
            <a
              href="/learn/maliki-wudu-obligations"
              className="btn-gold text-sm py-3 px-6 shrink-0"
            >
              <span>ابدأ الدرس الأوّل</span>
              <ArrowLeft className="w-4 h-4" />
            </a>
          </div>
        )}
      </div>

      {/* Detailed Sections Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Completed Lessons & Quiz Results */}
        <section className="card-surface p-6 bg-white space-y-4">
          <h3 className="text-lg font-extrabold text-siraj-emerald border-b border-siraj-sage pb-3 flex items-center gap-2">
            <Award className="w-5 h-5 text-siraj-gold-dark" />
            الدروس المكتملة ونتائج الاختبارات
          </h3>

          {progress.completedLessons.length === 0 && quizEntries.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <BookOpen className="w-10 h-10 text-siraj-muted mx-auto opacity-50" />
              <p className="text-sm font-bold text-siraj-text">
                لا توجد دروس مكتملة أو نتائج اختبارات مسجّلة حتى الآن
              </p>
              <p className="text-xs text-siraj-muted">
                عندما تكمل درساً أو تجيب عن اختباره القصير ستظهر نتيجتك الحقيقية هنا.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {Array.from(
                new Set([...progress.completedLessons, ...Object.keys(progress.quizResults)])
              ).map((slug) => {
                const info = lessonMap.get(slug);
                const isCompleted = progress.completedLessons.includes(slug);
                const quiz = progress.quizResults[slug];

                return (
                  <div
                    key={slug}
                    className="p-4 rounded-xl border border-siraj-sage bg-siraj-cream/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        {isCompleted && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            مكتمل
                          </span>
                        )}
                        {quiz && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-siraj-emerald-dark bg-siraj-gold-light px-2.5 py-0.5 rounded-full">
                            أفضل نتيجة: {quiz.bestScore} / {quiz.total}
                          </span>
                        )}
                      </div>
                      <a
                        href={`/learn/${slug}`}
                        className="text-base font-bold text-siraj-emerald hover:underline"
                      >
                        {info?.titleAr || slug}
                      </a>
                      {quiz && (
                        <p className="text-xs text-siraj-muted mt-0.5">
                          آخر نتيجة: {quiz.lastScore}/{quiz.total} • عدد المحاولات: {quiz.attempts}
                        </p>
                      )}
                    </div>

                    <a
                      href={`/learn/${slug}`}
                      className="btn-secondary text-xs py-2 px-3.5 self-start sm:self-center shrink-0"
                    >
                      فتح الدرس
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Bookmarked Lessons & Personal Notes */}
        <section className="card-surface p-6 bg-white space-y-4">
          <h3 className="text-lg font-extrabold text-siraj-emerald border-b border-siraj-sage pb-3 flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-siraj-gold-dark" />
            الدروس المحفوظة والملاحظات الشخصية
          </h3>

          {progress.bookmarkedLessons.length === 0 && noteEntries.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <FileText className="w-10 h-10 text-siraj-muted mx-auto opacity-50" />
              <p className="text-sm font-bold text-siraj-text">
                قائمة الدروس المحفوظة والملاحظات فارغة حالياً
              </p>
              <p className="text-xs text-siraj-muted">
                يمكنك حفظ أيّ درس في المفضلة أو تدوين فوائدك الخاصة أثناء القراءة للرجوع إليها هنا.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {progress.bookmarkedLessons.map((slug) => {
                const info = lessonMap.get(slug);
                return (
                  <div
                    key={slug}
                    className="p-4 rounded-xl border border-siraj-sage bg-siraj-cream/40 flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-xs font-bold text-siraj-gold-dark block mb-0.5">
                        {info?.categoryTitle || 'درس محفوظ'}
                      </span>
                      <a
                        href={`/learn/${slug}`}
                        className="text-base font-bold text-siraj-emerald hover:underline"
                      >
                        {info?.titleAr || slug}
                      </a>
                    </div>
                    <div className="flex items-center gap-2">
                      <a href={`/learn/${slug}`} className="btn-secondary text-xs py-1.5 px-3">
                        فتح
                      </a>
                      <button
                        type="button"
                        onClick={() => setProgress(toggleLessonBookmark(slug))}
                        className="text-xs text-red-700 hover:underline px-2 py-1"
                      >
                        إزالة
                      </button>
                    </div>
                  </div>
                );
              })}

              {noteEntries.map(([slug, note]) => {
                const info = lessonMap.get(slug);
                return (
                  <div
                    key={`note-${slug}`}
                    className="p-4 rounded-xl border border-siraj-gold/40 bg-siraj-gold-light/30 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <a
                        href={`/learn/${slug}`}
                        className="text-sm font-bold text-siraj-emerald hover:underline"
                      >
                        ملاحظتي على: {info?.titleAr || slug}
                      </a>
                      <span className="text-[11px] text-siraj-muted">
                        {new Date(note.updatedAt).toLocaleDateString('ar-TN')}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-siraj-text whitespace-pre-line bg-white p-3 rounded-lg border border-siraj-sage">
                      {note.content}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Footer action to reset local data */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleResetProgress}
          className="inline-flex items-center gap-1.5 text-xs text-siraj-muted hover:text-red-700 transition-colors px-3 py-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>مسح بيانات التقدّم المحلّية من هذا المتصفح</span>
        </button>
      </div>
    </div>
  );
}
