import React, { useState, useEffect } from 'react';
import {
  Maximize2, Minimize2, Plus, Minus,
  BookOpen,
  Video,
  Sparkles,
  HelpCircle,
  Library,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Volume2,
  AlertTriangle,
  Save,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import type { Lesson, PlannedLessonItem } from '@/types';
import {
  loadProgress,
  recordLessonOpened,
  toggleLessonBookmark,
  toggleLessonCompleted,
  saveLessonNote,
} from '@/lib/progress';
import { getVideoEmbedInfo } from '@/lib/content-guard';
import InteractiveObligationsSummary from './InteractiveObligationsSummary';
import QuizEngine from '../quizzes/QuizEngine';

export type LessonTab = 'lesson' | 'video' | 'summary' | 'quiz' | 'sources';

interface LessonWorkspaceProps {
  lesson: Lesson;
  previousLesson: PlannedLessonItem | null;
  nextLesson: PlannedLessonItem | null;
  children?: React.ReactNode;
}

export default function LessonWorkspace({
  lesson,
  previousLesson,
  nextLesson,
  children,
}: LessonWorkspaceProps) {
  const [fontSize, setFontSize] = useState(19);
  const [focused, setFocused] = useState(false);
  const [outline, setOutline] = useState<{id:string; title:string}[]>([]);
  const article = React.useRef<HTMLElement>(null);
  const bar = React.useRef<HTMLDivElement>(null);
  const [activeTab, changeTab] = useState<LessonTab>('lesson');
  const setActiveTab = (tab: LessonTab) => {
    if (window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    changeTab(tab);
    setFocused(false);
    requestAnimationFrame(() => {
      bar.current?.scrollIntoView({block:'start', behavior:'instant'});
      bar.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus({preventScroll:true});
    });
  };

  useEffect(() => {
    if (activeTab !== 'lesson' || !article.current) return;
    const headings = article.current.querySelectorAll('h2,h3');
    setOutline(Array.from(headings, (heading, index) => {
      if (!heading.id) heading.id = 'reading-section-' + index;
      return {id: heading.id, title: heading.textContent || ''};
    }));
  }, [activeTab, lesson.slug]);

  const toggleReading = () => {
    changeTab('lesson');
    setFocused(!focused);
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + (focused ? '' : '#read'));
    requestAnimationFrame(() => (focused ? bar.current : article.current)?.scrollIntoView({behavior:'instant'}));
  };

  useEffect(() => {
    if (!focused) return;
    const exit = (e: KeyboardEvent) => { if (e.key === 'Escape') toggleReading(); };
    window.addEventListener('keydown', exit);
    return () => window.removeEventListener('keydown', exit);
  }, [focused]);

  useEffect(() => {
    const openShortcut = () => {
      const hash = window.location.hash;
      if (hash === '#summary') changeTab('summary');
      if (hash === '#read') changeTab('lesson');
      setFocused(hash === '#read');
    };
    openShortcut();
    window.addEventListener('hashchange', openShortcut);
    return () => window.removeEventListener('hashchange', openShortcut);
  }, []);

  const [tunisianOpen, setTunisianOpen] = useState<boolean>(false);
  const [isBookmarked, setIsBookmarked] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [noteText, setNoteText] = useState<string>('');
  const [noteSavedToast, setNoteSavedToast] = useState<boolean>(false);
  const [localPreviewVideoUrl, setLocalPreviewVideoUrl] = useState<string | null>(null);

  useEffect(() => {
    const updated = recordLessonOpened(lesson.slug, lesson.titleAr, lesson.categorySlug);
    setIsBookmarked(updated.bookmarkedLessons.includes(lesson.slug));
    setIsCompleted(updated.completedLessons.includes(lesson.slug));
    setNoteText(updated.lessonNotes[lesson.slug]?.content || '');

    const syncFromEvent = () => {
      const latest = loadProgress();
      setIsBookmarked(latest.bookmarkedLessons.includes(lesson.slug));
      setIsCompleted(latest.completedLessons.includes(lesson.slug));
    };
    window.addEventListener('siraj:progress-updated', syncFromEvent);
    return () => window.removeEventListener('siraj:progress-updated', syncFromEvent);
  }, [lesson.slug, lesson.titleAr, lesson.categorySlug]);

  const handleToggleBookmark = () => {
    const updated = toggleLessonBookmark(lesson.slug);
    setIsBookmarked(updated.bookmarkedLessons.includes(lesson.slug));
  };

  const handleToggleCompleted = () => {
    const updated = toggleLessonCompleted(lesson.slug, lesson.categorySlug);
    setIsCompleted(updated.completedLessons.includes(lesson.slug));
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    saveLessonNote(lesson.slug, noteText);
    setNoteSavedToast(true);
    setTimeout(() => setNoteSavedToast(false), 2500);
  };

  const videoInfo = getVideoEmbedInfo(
    lesson.videoId,
    lesson.videoUrl || localPreviewVideoUrl || undefined
  );

  const handleLocalVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localPreviewVideoUrl) {
      URL.revokeObjectURL(localPreviewVideoUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setLocalPreviewVideoUrl(objectUrl);
  };

  const tabs: { id: LessonTab; label: string; icon: React.ReactNode }[] = [
    { id: 'lesson', label: 'الدرس', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'video', label: 'الفيديو', icon: <Video className="w-4 h-4" /> },
    { id: 'summary', label: 'الملخّص', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'quiz', label: 'اختبر نفسك', icon: <HelpCircle className="w-4 h-4" /> },
    { id: 'sources', label: 'المصادر', icon: <Library className="w-4 h-4" /> },
  ];

  return (
    <div className={focused ? 'study focus-reading' : 'study'}>
      {/* Action Bar & Segmented Controls */}
      <div ref={bar} className="study-bar">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Segmented Control Tabs */}
          <div
            className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-siraj-sage shadow-sm overflow-x-auto"
            role="tablist"
            onKeyDown={event => {
              const offset = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0;
              if (!offset) return;
              event.preventDefault();
              const index = tabs.findIndex(t => t.id === activeTab);
              const next = tabs[(index + offset + tabs.length) % tabs.length];
              setActiveTab(next.id);
              event.currentTarget.querySelectorAll('button')[(index + offset + tabs.length) % tabs.length]?.scrollIntoView({block:'nearest',inline:'nearest'});
            }}
            aria-label="أقسام الدرس"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  data-testid={`tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-siraj-emerald text-white shadow-sm'
                      : 'text-siraj-text hover:bg-siraj-cream hover:text-siraj-emerald'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Bookmark & Mark Completed Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleBookmark}
              data-testid="bookmark-lesson-btn"
              aria-pressed={isBookmarked}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition-all ${
                isBookmarked
                  ? 'bg-siraj-gold-light border-siraj-gold text-siraj-emerald-dark'
                  : 'bg-white border-siraj-sage text-siraj-text hover:border-siraj-emerald'
              }`}
            >
              <Bookmark
                className={`w-4 h-4 ${isBookmarked ? 'fill-siraj-gold text-siraj-gold-dark' : ''}`}
              />
              <span>{isBookmarked ? 'محفوظ في المفضلة' : 'حفظ الدرس'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleCompleted}
              data-testid="complete-lesson-btn"
              aria-pressed={isCompleted}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition-all ${
                isCompleted
                  ? 'bg-siraj-emerald border-siraj-emerald text-white shadow-sm'
                  : 'bg-white border-siraj-emerald/30 text-siraj-emerald hover:bg-siraj-sage/50'
              }`}
            >
              <CheckCircle2
                className={`w-4 h-4 ${isCompleted ? 'text-siraj-gold' : 'text-siraj-emerald'}`}
              />
              <span>{isCompleted ? 'مكتمل ✓' : 'تحديد كمكتمل'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="reading-tools">
        <button type="button" className="focus-toggle" aria-pressed={focused} onClick={toggleReading}>
          {focused ? <Minimize2/> : <Maximize2/>}
          {focused ? 'العودة إلى الدرس' : 'قراءة مركّزة'}
        </button>
        {activeTab === 'lesson' && <div role="group" aria-label="حجم الخط">
          <button aria-label="تصغير الخط" disabled={fontSize<=15} onClick={()=>setFontSize(fontSize-2)}><Minus/></button>
          <output>{fontSize}</output>
          <button aria-label="تكبير الخط" disabled={fontSize>=29} onClick={()=>setFontSize(fontSize+2)}><Plus/></button>
        </div>}
      </div>

      {/* TAB 1: الدرس (Lesson Text, Objectives, Tunisian Explanation, Key Concepts, Notes) */}
      {activeTab === 'lesson' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" data-testid="panel-lesson">
          {/* Main Lesson Reading Column */}
          <div className="lg:col-span-8 space-y-8">
            {/* Learning Objectives Box */}
            <section
              className="card-surface p-6 bg-white border-r-4 border-r-siraj-emerald"
              aria-labelledby="objectives-heading"
            >
              <h2
                id="objectives-heading"
                className="text-lg font-extrabold text-siraj-emerald mb-3 flex items-center gap-2"
              >
                <Sparkles className="w-5 h-5 text-siraj-gold-dark" />
                أهداف التعلّم في هذا الدرس
              </h2>
              <p className="text-xs text-siraj-muted mb-3">
                بنهاية هذا الدرس، يُتوقّع من المتعلّم بإذن الله أن يكون قادراً على:
              </p>
              <ul className="space-y-2">
                {lesson.objectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm sm:text-base text-siraj-text">
                    <CheckCircle2 className="w-4 h-4 text-siraj-emerald shrink-0 mt-1" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Optional Audio Player Placeholder / Notice */}
            {lesson.audioUrl ? (
              <div className="card-surface p-4 bg-siraj-cream/60 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Volume2 className="w-5 h-5 text-siraj-emerald" />
                  <span className="text-sm font-bold text-siraj-text">القراءة الصوتية للدرس</span>
                </div>
                <audio controls src={lesson.audioUrl} className="w-full max-w-xs" />
              </div>
            ) : null}

            {/* MDX Rendered Lesson Content */}
            <article ref={article} style={{fontSize}} className="card-surface p-6 sm:p-8 lg:p-10 bg-white lesson-prose">
              {children}
            </article>

            {/* Optional Expandable Tunisian Arabic Explanation: نفهموها بالتونسي */}
            {lesson.tunisianExplanation && (
              <section
                className="card-surface overflow-hidden border-2 border-siraj-gold/40 bg-gradient-to-b from-siraj-gold-light/40 to-white"
                data-testid="tunisian-explanation-section"
              >
                <button
                  type="button"
                  onClick={() => setTunisianOpen(!tunisianOpen)}
                  aria-expanded={tunisianOpen}
                  data-testid="tunisian-explanation-toggle"
                  className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-right hover:bg-siraj-gold-light/50 transition-colors focus:outline-none"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-siraj-emerald text-siraj-gold flex items-center justify-center font-bold text-sm shrink-0">
                      TN
                    </span>
                    <div>
                      <span className="text-xs font-bold text-siraj-gold-dark block">
                        تبسيط إضافي باللهجة التونسية (اختياري)
                      </span>
                      <h3 className="text-lg sm:text-xl font-extrabold text-siraj-emerald">
                        {lesson.tunisianExplanation.title}
                      </h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-siraj-emerald bg-white px-3 py-1.5 rounded-lg border border-siraj-sage">
                    <span>{tunisianOpen ? 'إخفاء التبسيط' : 'اقرأ بالدارجة التونسية'}</span>
                    {tunisianOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {tunisianOpen && (
                  <div className="px-6 pb-6 pt-2 border-t border-siraj-gold/20 space-y-3">
                    <p className="text-base sm:text-lg text-siraj-text leading-relaxed font-medium bg-white p-4 rounded-xl border border-siraj-sage">
                      {lesson.tunisianExplanation.content}
                    </p>
                    <p className="text-xs text-siraj-muted flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-siraj-gold-dark shrink-0" />
                      <span>{lesson.tunisianExplanation.disclaimer}</span>
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Key Concepts Grid */}
            {lesson.keyConcepts && lesson.keyConcepts.length > 0 && (
              <section className="card-surface p-6 sm:p-8 bg-white">
                <h3 className="text-xl font-extrabold text-siraj-emerald mb-4">
                  المفاهيم والمصطلحات الأساسية
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {lesson.keyConcepts.map((concept, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-siraj-cream/60 border border-siraj-sage"
                    >
                      <h4 className="font-bold text-base text-siraj-emerald mb-1">
                        {concept.term}
                      </h4>
                      <p className="text-sm text-siraj-text leading-relaxed">
                        {concept.definition}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Quick CTA to Interactive Summary & Quiz */}
            <div className="card-surface p-6 bg-siraj-emerald text-white flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  هل أتممت قراءة الشرح؟ ثبّت معلوماتك الآن
                </h3>
                <p className="text-sm text-siraj-sage mt-1">
                  راجع أهم الأفكار أو انتقل إلى الاختبار القصير.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('summary')}
                  className="btn-secondary text-xs sm:text-sm py-2.5 px-4"
                >
                  الملخّص التفاعلي
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('quiz')}
                  className="btn-gold text-xs sm:text-sm py-2.5 px-4"
                >
                  اختبر نفسك
                </button>
              </div>
            </div>
          </div>

          {/* Sidebar Column: Table of Contents, Notes, Quick Sources */}
          <aside className="lg:col-span-4 space-y-6">
            {/* Table of Contents */}
            <div className="card-surface p-5 bg-white">
              <h3 className="text-base font-extrabold text-siraj-emerald mb-3 pb-2 border-b border-siraj-sage">
                فهرس عناصر الدرس
              </h3>
              <ol className="reading-index">
                {outline.map(({id,title}) => <li key={id}><a href={'#'+id}>{title}</a></li>)}
                {!outline.length && <li><a href="#objectives-heading">أهداف الدرس</a></li>}
              </ol>
              <div className="mt-4 pt-3 border-t border-siraj-sage flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('summary')}
                  className="w-full text-right text-xs font-bold text-siraj-emerald hover:underline flex items-center justify-between"
                >
                  <span>فتح ملخّص الدرس</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('quiz')}
                  className="w-full text-right text-xs font-bold text-siraj-gold-dark hover:underline flex items-center justify-between"
                >
                  <span>الانتقال إلى الاختبار ({lesson.quiz.length})</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Personal Learner Notes (LocalStorage) */}
            <div className="card-surface p-5 bg-white">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-base font-extrabold text-siraj-emerald flex items-center gap-2">
                  <FileText className="w-4 h-4 text-siraj-gold-dark" />
                  ملاحظاتي الخاصة على الدرس
                </h3>
                {noteSavedToast && (
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    تم الحفظ ✓
                  </span>
                )}
              </div>
              <p className="text-xs text-siraj-muted mb-3">
                تُحفظ الملاحظات على هذا المتصفّح، وقد تُزامَن مع سجلّ التقدّم المتاح للمعلّمين عند تسجيل الدخول.
              </p>
              <form onSubmit={handleSaveNote} className="space-y-3">
                <textarea
                  rows={4}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="اكتب فوائد الدرس أو النقاط التي تودّ مراجعتها لاحقاً..."
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-3 text-sm text-siraj-text placeholder-siraj-muted focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-siraj-sage hover:bg-siraj-emerald hover:text-white text-siraj-emerald font-bold text-xs py-2.5 px-4 transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ الملاحظة</span>
                </button>
              </form>
            </div>

            {/* Primary Source Quick Card */}
            <div className="card-surface p-5 bg-siraj-cream/60 border border-siraj-sage">
              <h3 className="text-sm font-extrabold text-siraj-emerald mb-2 flex items-center gap-1.5">
                <Library className="w-4 h-4 text-siraj-gold-dark" />
                من مصادر الدرس
              </h3>
              <p className="text-xs text-siraj-text leading-relaxed mb-3">
                {lesson.sources[0]?.title || 'لم يُضف مصدر بعد.'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('sources')}
                className="text-xs font-bold text-siraj-emerald hover:underline inline-flex items-center gap-1"
              >
                <span>عرض المصادر والروابط الموثّقة</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: الفيديو (Honest Missing Video Fallback, Direct MP4/R2 Player, or Approved YouTube Embed) */}
      {activeTab === 'video' && (
        <div className="card-surface p-8 sm:p-12 bg-white text-center" data-testid="panel-video">
          {videoInfo.hasVideo && videoInfo.videoType === 'youtube' && videoInfo.embedUrl ? (
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="aspect-video w-full rounded-2xl overflow-hidden border border-siraj-sage shadow-soft bg-black">
                <iframe
                  src={videoInfo.embedUrl}
                  title={`فيديو درس: ${lesson.titleAr}`}
                  className="w-full h-full"
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <p className="text-xs text-siraj-muted">
                يُعرض الفيديو عبر وضع الخصوصية المحسّن في يوتيوب (youtube-nocookie).
              </p>
            </div>
          ) : videoInfo.hasVideo && videoInfo.videoType === 'direct' && videoInfo.directVideoUrl ? (
            <div className="max-w-3xl mx-auto space-y-4">
              {localPreviewVideoUrl && (
                <div className="p-3 rounded-xl bg-siraj-gold-light border border-siraj-gold/40 flex items-center justify-between text-xs text-siraj-emerald-dark">
                  <span className="font-bold">
                    معاينة محلية مؤقتة من جهازك (لحفظ الفيديو دائماً ضعه في مجلد public/videos/)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(localPreviewVideoUrl);
                      setLocalPreviewVideoUrl(null);
                    }}
                    className="underline font-bold hover:text-red-700"
                  >
                    إلغاء المعاينة
                  </button>
                </div>
              )}
              <div className="aspect-video w-full rounded-2xl overflow-hidden border border-siraj-sage shadow-soft bg-black">
                <video
                  src={videoInfo.directVideoUrl}
                  controls
                  preload="metadata"
                  className="w-full h-full object-contain"
                >
                  متصفحك لا يدعم تشغيل الفيديو المباشر.
                </video>
              </div>
              <p className="text-xs text-siraj-muted">
                مشغّل الفيديو التعليمي المباشر — مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله ببسكرة
              </p>
            </div>
          ) : (
            <div className="max-w-lg mx-auto py-6 space-y-4" data-testid="missing-video-state">
              <div className="w-16 h-16 rounded-2xl bg-siraj-sage/60 text-siraj-emerald flex items-center justify-center mx-auto">
                <Video className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-extrabold text-siraj-emerald">
                {videoInfo.fallbackMessageAr}
              </h3>
              <p className="text-sm sm:text-base text-siraj-muted leading-relaxed">
                نلتزم في مدرسة عمر بن الخطاب ببسكرة بعدم تضمين أي مقطع مرئي قبل استكمال إنتاجه ومراجعته العلمية الشرعية بدقّة. يمكنك دراسة الشرح النصّي الكامل والملخّص البصري التفاعلي واختبار الفهم الآن.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('lesson')}
                  className="btn-primary text-sm py-2.5 px-5"
                >
                  العودة إلى نص الدرس
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('summary')}
                  className="btn-secondary text-sm py-2.5 px-5"
                >
                  استعراض الملخّص التفاعلي
                </button>
              </div>

              {/* Local Video File Preview Picker for Author Testing */}
              <div className="mt-6 pt-5 border-t border-siraj-sage">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-siraj-emerald hover:text-siraj-gold-dark cursor-pointer bg-siraj-cream px-4 py-2 rounded-xl border border-siraj-sage transition-colors">
                  <Video className="w-4 h-4" />
                  <span>معاينة ملف فيديو (.mp4 / .webm) من جهازك</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/ogg"
                    onChange={handleLocalVideoSelect}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: الملخّص (Interactive 7 Obligations Visual Aid) */}
      {activeTab === 'summary' && (
        <div data-testid="panel-summary">
          {lesson.obligationsSummary && lesson.obligationsSummary.length > 0 ? (
            <InteractiveObligationsSummary
              obligations={lesson.obligationsSummary}
              onSwitchToQuiz={() => setActiveTab('quiz')}
            />
          ) : (
            <div className="card-surface p-8 bg-white text-center">
              <p className="text-base text-siraj-muted">{lesson.description}</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: اختبر نفسك (6-Question Interactive Quiz) */}
      {activeTab === 'quiz' && (
        <div data-testid="panel-quiz">
          {lesson.quiz.length ? <QuizEngine
            lessonSlug={lesson.slug}
            lessonTitle={lesson.titleAr}
            categorySlug={lesson.categorySlug}
            questions={lesson.quiz}
            onReviewLesson={() => setActiveTab('lesson')}
          /> : <p className="card-surface p-8">لا يوجد اختبار لهذا الدرس حاليًا.</p>}
        </div>
      )}

      {/* TAB 5: المصادر (Verified References & Citations) */}
      {activeTab === 'sources' && (
        <div className="card-surface p-6 sm:p-8 bg-white space-y-6" data-testid="panel-sources">
          <div className="border-b border-siraj-sage pb-4">
            <span className="badge-emerald mb-2">التوثيق والأمانة العلمية</span>
            <h3 className="text-2xl font-extrabold text-siraj-emerald">
              المصادر والمراجع المعتمدة للدرس
            </h3>
            <p className="text-sm text-siraj-muted mt-1">
              يمكنك الرجوع إلى هذه المصادر للمراجعة والاستزادة.
            </p>
          </div>

          <div className="space-y-4">
            {lesson.sources.map((src, index) => (
              <div
                key={index}
                className="p-5 rounded-2xl border border-siraj-sage bg-siraj-cream/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-siraj-emerald text-white text-xs font-bold flex items-center justify-center">
                      {index + 1}
                    </span>
                    <h4 className="text-base sm:text-lg font-bold text-siraj-emerald">
                      {src.title}
                    </h4>
                  </div>
                  {src.author && (
                    <p className="text-xs font-semibold text-siraj-text pr-8">
                      المؤلف / الجهة: {src.author}
                    </p>
                  )}
                  {src.reference && (
                    <p className="text-xs text-siraj-muted pr-8">الموضع: {src.reference}</p>
                  )}
                </div>

                {src.url && (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary text-xs py-2.5 px-4 shrink-0 self-start sm:self-center"
                  >
                    <span>فتح المصدر الأصلي</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-siraj-sage/40 border border-siraj-sage text-xs text-siraj-text leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <strong>ملاحظة منهجية: </strong>
              لا تعتمد مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله ببسكرة على النصوص المولّدة آلياً كمصدر للأحكام الشرعية، بل يُشترط ربط كل درس بمتون ومصادر علمية معروفة ومراجعة بشرية متخصصة قبل النشر الرسمي.
            </div>
            <a
              href={`/editorial-policy?lesson=${encodeURIComponent(lesson.titleAr)}#report-correction`}
              className="btn-secondary text-xs py-2 px-3.5 whitespace-nowrap shrink-0"
            >
              الإبلاغ عن ملاحظة في هذا الدرس
            </a>
          </div>
        </div>
      )}

      {/* Previous / Next Lesson Navigation Footer */}
      <nav
        className="pt-6 border-t border-siraj-sage grid grid-cols-1 sm:grid-cols-2 gap-4"
        aria-label="التنقل بين دروس المسار"
      >
        {previousLesson ? (
          previousLesson.status !== 'coming_soon' && previousLesson.slug ? (
            <a
              href={`/learn/${previousLesson.slug}`}
              className="card-surface card-surface-hover p-4 flex items-center gap-3"
            >
              <ArrowRight className="w-5 h-5 text-siraj-emerald shrink-0" />
              <div>
                <span className="text-xs text-siraj-muted block">الدرس السابق</span>
                <span className="text-sm font-bold text-siraj-emerald">
                  {previousLesson.titleAr}
                </span>
              </div>
            </a>
          ) : (
            <div className="card-surface p-4 opacity-75 bg-siraj-cream/50 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs text-siraj-muted block">الدرس السابق في الخطة</span>
                <span className="text-sm font-bold text-siraj-text">{previousLesson.titleAr}</span>
              </div>
              <span className="badge-emerald">قريبًا</span>
            </div>
          )
        ) : (
          <a
            href={`/courses/${lesson.categorySlug}`}
            className="card-surface card-surface-hover p-4 flex items-center gap-3"
          >
            <ArrowRight className="w-5 h-5 text-siraj-emerald shrink-0" />
            <div>
              <span className="text-xs text-siraj-muted block">العودة إلى المسار</span>
              <span className="text-sm font-bold text-siraj-emerald">
                صفحة مسار {lesson.category}
              </span>
            </div>
          </a>
        )}

        {nextLesson ? (
          nextLesson.status !== 'coming_soon' && nextLesson.slug ? (
            <a
              href={`/learn/${nextLesson.slug}`}
              className="card-surface card-surface-hover p-4 flex items-center justify-between gap-3 text-left"
            >
              <div className="text-right">
                <span className="text-xs text-siraj-muted block">الدرس التالي</span>
                <span className="text-sm font-bold text-siraj-emerald">{nextLesson.titleAr}</span>
              </div>
              <ArrowLeft className="w-5 h-5 text-siraj-emerald shrink-0" />
            </a>
          ) : (
            <div className="card-surface p-4 bg-siraj-cream/50 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs text-siraj-muted block">الدرس التالي في الخطة</span>
                <span className="text-sm font-bold text-siraj-text">{nextLesson.titleAr}</span>
              </div>
              <span className="text-xs font-bold bg-white border border-siraj-sage text-siraj-muted px-2.5 py-1 rounded-full shrink-0">
                قيد الإعداد
              </span>
            </div>
          )
        ) : null}
      </nav>
    </div>
  );
}
