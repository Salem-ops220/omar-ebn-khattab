import { useState, useEffect } from 'react';
import {
  Scale,
  BookOpen,
  Calculator,
  HelpCircle,
  CheckSquare,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Lock,
  Sparkles,
} from 'lucide-react';
import type { ObligationItem, QuizQuestion } from '@/types';
import { loadProgress, toggleWuduChecklistItem } from '@/lib/progress';
import QuizEngine from '../quizzes/QuizEngine';

interface ToolsHubClientProps {
  wuduObligations: ObligationItem[];
  wuduQuizQuestions: QuizQuestion[];
}

type ActiveToolPanel = 'checklist' | 'fiqh-guide' | 'quiz';

export default function ToolsHubClient({
  wuduObligations,
  wuduQuizQuestions,
}: ToolsHubClientProps) {
  const [activeTool, setActiveTool] = useState<ActiveToolPanel>('checklist');
  const [studiedIds, setStudiedIds] = useState<string[]>([]);
  const [selectedFiqhTopic, setSelectedFiqhTopic] = useState<
    'wudu' | 'purification' | 'salah' | 'fasting'
  >('wudu');

  useEffect(() => {
    const sync = () => {
      const progress = loadProgress();
      setStudiedIds(progress.wuduChecklistStudied);
    };
    sync();
    window.addEventListener('siraj:progress-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('siraj:progress-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const handleToggleStudied = (id: string) => {
    const updated = toggleWuduChecklistItem(id);
    setStudiedIds(updated.wuduChecklistStudied);
  };

  const studiedCount = wuduObligations.filter((o) => studiedIds.includes(o.id)).length;

  return (
    <div className="space-y-12" data-testid="tools-hub">
      {/* Overview Cards of All 5 Tools (Distinguishing Active Tools from Planned Tools) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Tool 1: Interactive Maliki Fiqh Guide (ACTIVE) */}
        <div className="card-surface p-6 bg-white flex flex-col justify-between border-2 border-siraj-emerald/20">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-xl bg-siraj-sage text-siraj-emerald flex items-center justify-center">
                <Scale className="w-6 h-6" />
              </span>
              <span className="badge-gold">متاح ومفعّل</span>
            </div>
            <h3 className="text-xl font-extrabold text-siraj-emerald">
              1. دليل الفقه المالكي التفاعلي
            </h3>
            <p className="text-sm text-siraj-muted leading-relaxed">
              دليل تعليمي منظّم لأبواب الطهارة، والوضوء، والصلاة، والصيام وفق المذهب المالكي، مربوط بدرس فرائض الوضوء السبعة واختباره.
            </p>
          </div>
          <div className="pt-5 mt-5 border-t border-siraj-sage">
            <button
              type="button"
              onClick={() => setActiveTool('fiqh-guide')}
              className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                activeTool === 'fiqh-guide'
                  ? 'bg-siraj-emerald text-white shadow-sm'
                  : 'bg-siraj-sage/60 text-siraj-emerald hover:bg-siraj-sage'
              }`}
            >
              <span>استخدم الدليل التفاعلي</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tool 5: Interactive Wudu Learning Checklist (ACTIVE) */}
        <div className="card-surface p-6 bg-white flex flex-col justify-between border-2 border-siraj-emerald/20">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-xl bg-siraj-sage text-siraj-emerald flex items-center justify-center">
                <CheckSquare className="w-6 h-6" />
              </span>
              <span className="badge-gold">متاح ومفعّل ({studiedCount}/7)</span>
            </div>
            <h3 className="text-xl font-extrabold text-siraj-emerald">
              2. قائمة مراجعة فرائض الوضوء السبعة
            </h3>
            <p className="text-sm text-siraj-muted leading-relaxed">
              أداة تفاعلية لمراجعة الفرائض السبعة للوضوء في المذهب المالكي وتحديد كل فرض تمت دراسته واستيعابه.
            </p>
          </div>
          <div className="pt-5 mt-5 border-t border-siraj-sage">
            <button
              type="button"
              onClick={() => setActiveTool('checklist')}
              className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                activeTool === 'checklist'
                  ? 'bg-siraj-emerald text-white shadow-sm'
                  : 'bg-siraj-sage/60 text-siraj-emerald hover:bg-siraj-sage'
              }`}
            >
              <span>افتح قائمة المراجعة</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tool 4: Islamic Learning Quiz (ACTIVE) */}
        <div className="card-surface p-6 bg-white flex flex-col justify-between border-2 border-siraj-emerald/20">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-xl bg-siraj-sage text-siraj-emerald flex items-center justify-center">
                <HelpCircle className="w-6 h-6" />
              </span>
              <span className="badge-gold">متاح ومفعّل</span>
            </div>
            <h3 className="text-xl font-extrabold text-siraj-emerald">
              3. الاختبار الفقهي التفاعلي
            </h3>
            <p className="text-sm text-siraj-muted leading-relaxed">
              اختبر معلوماتك الشرعية عبر أسئلة مراجعة موثّقة من متن الأخضري مع تصحيح فوري وشرح لكل مسألة.
            </p>
          </div>
          <div className="pt-5 mt-5 border-t border-siraj-sage">
            <button
              type="button"
              onClick={() => setActiveTool('quiz')}
              className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                activeTool === 'quiz'
                  ? 'bg-siraj-emerald text-white shadow-sm'
                  : 'bg-siraj-sage/60 text-siraj-emerald hover:bg-siraj-sage'
              }`}
            >
              <span>ابدأ الاختبار الآن</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tool 2: Quran Search (PLANNED - Transparent State) */}
        <div
          className="card-surface p-6 bg-siraj-cream/60 border border-siraj-sage flex flex-col justify-between"
          data-testid="planned-tool-quran-search"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-xl bg-white border border-siraj-sage text-siraj-muted flex items-center justify-center">
                <BookOpen className="w-6 h-6" />
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-siraj-sage text-xs font-bold text-siraj-muted">
                <Lock className="w-3 h-3" />
                قريبًا — قيد الإعداد
              </span>
            </div>
            <h3 className="text-xl font-bold text-siraj-text">4. الباحث القرآني الموثّق</h3>
            <p className="text-sm text-siraj-muted leading-relaxed">
              بحث بالكلمة والسورة ورقم الآية مع التفسير المختصر المعتمد ومراعاة رواية قالون عن نافع.
            </p>
            <div className="p-3 rounded-xl bg-white border border-siraj-sage text-xs text-siraj-text leading-relaxed">
              <strong>سبب حالة «قريبًا»: </strong>
              تلتزم مدرسة عمر بن الخطاب ببسكرة بعدم توليد الآيات القرآنية عبر نماذج الذكاء الاصطناعي مطلقاً؛ ستُفعّل هذه الأداة فور ربط قاعدة بيانات نصّ قرآني مرخّصة ومحقّقة برسم المصحف الشريف.
            </div>
          </div>
          <div className="pt-4 mt-4 border-t border-siraj-sage">
            <span className="block w-full py-2.5 px-4 rounded-xl bg-white border border-siraj-sage text-center text-xs font-bold text-siraj-muted cursor-not-allowed">
              قيد التجهيز بانتظار قاعدة البيانات القرآنية المحقّقة
            </span>
          </div>
        </div>

        {/* Tool 3: Zakat Calculator (PLANNED - Transparent State) */}
        <div
          className="card-surface p-6 bg-siraj-cream/60 border border-siraj-sage flex flex-col justify-between md:col-span-2 lg:col-span-2"
          data-testid="planned-tool-zakat-calculator"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="w-11 h-11 rounded-xl bg-white border border-siraj-sage text-siraj-muted flex items-center justify-center">
                <Calculator className="w-6 h-6" />
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-siraj-sage text-xs font-bold text-siraj-muted">
                <Lock className="w-3 h-3" />
                قريبًا — بانتظار المراجعة الفقهية المعتمدة
              </span>
            </div>
            <h3 className="text-xl font-bold text-siraj-text">
              5. حاسبة الزكاة التعليمية (وفق المذهب المالكي)
            </h3>
            <p className="text-sm text-siraj-muted leading-relaxed">
              مخطّط لحساب زكاة العين (النقود والمدخرات والذهب) مع اختيار العملة (الدينار التونسي TND وغيرها)، وبيان شروط النصاب والحول في الفقه المالكي بشفافية تامّة.
            </p>
            <div className="p-3.5 rounded-xl bg-white border border-siraj-sage text-xs text-siraj-text leading-relaxed">
              <strong>الالتزام الشرعي والمنهجي: </strong>
              تمتنع مدرسة عمر بن الخطاب ببسكرة عن نشر معادلات حساب زكاة آلية قبل إتمام المراجعة العلمية الدقيقة لجميع الحالات الفقهية المالكية (أحكام الديون، عروض التجارة، الحليّ، وتقدير النصاب المحلي) من قِبل مختصين مؤهلين.
            </div>
          </div>
          <div className="pt-4 mt-4 border-t border-siraj-sage">
            <span className="block w-full py-2.5 px-4 rounded-xl bg-white border border-siraj-sage text-center text-xs font-bold text-siraj-muted cursor-not-allowed">
              غير مفعّلة حالياً — بانتظار اعتماد المعادلات الفقهية رسمياً
            </span>
          </div>
        </div>
      </div>

      {/* Active Tool Interactive Workspace */}
      <div className="pt-4 border-t-2 border-siraj-sage">
        {/* WORKSPACE A: Interactive Wudu Learning Checklist */}
        {activeTool === 'checklist' && (
          <section
            className="card-surface p-6 sm:p-8 bg-white space-y-6"
            data-testid="wudu-checklist-tool"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-siraj-sage">
              <div>
                <span className="badge-emerald mb-2">أداة مراجعة ذاتية</span>
                <h2 className="text-2xl font-extrabold text-siraj-emerald">
                  قائمة مراجعة دراسة فرائض الوضوء السبعة
                </h2>
                <p className="text-sm text-siraj-muted mt-1">
                  حدّد كل فرض بعد قراءة حكمه واستيعابه لمتابعة تقدّمك الدراسي ({studiedCount} من{' '}
                  {wuduObligations.length} مكتمل).
                </p>
              </div>
              <a
                href="/learn/maliki-wudu-obligations"
                className="btn-secondary text-xs sm:text-sm py-2.5 px-4 shrink-0"
              >
                <span>فتح شرح الدرس الكامل</span>
                <ArrowLeft className="w-4 h-4" />
              </a>
            </div>

            {/* Mandatory Educational Disclaimer */}
            <div className="p-4 rounded-xl bg-siraj-gold-light/70 border border-siraj-gold/40 flex items-start gap-3 text-xs sm:text-sm text-siraj-emerald-dark">
              <AlertTriangle className="w-5 h-5 text-siraj-gold-dark shrink-0 mt-0.5" />
              <div>
                <strong>تنبيه مهم: </strong>
                هذه القائمة أداة تعليمية لمراجعة حفظك واستيعابك لفرائض الوضوء السبعة، وليست شهادة إجازة أو حكماً شرعياً فردياً بصحة عبادة معيّنة.
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full h-3 rounded-full bg-siraj-sage overflow-hidden">
              <div
                className="h-full bg-siraj-emerald transition-all duration-300"
                style={{ width: `${Math.round((studiedCount / wuduObligations.length) * 100)}%` }}
              />
            </div>

            {/* 7 Obligations Checklist */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {wuduObligations.map((item) => {
                const isChecked = studiedIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    data-testid={`checklist-item-${item.id}`}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start gap-3.5 ${
                      isChecked
                        ? 'bg-emerald-50/70 border-siraj-emerald shadow-sm'
                        : 'bg-siraj-cream/40 border-siraj-sage hover:border-siraj-gold'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleStudied(item.id)}
                      className="mt-1 w-5 h-5 rounded text-siraj-emerald focus:ring-siraj-gold"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-base text-siraj-emerald">
                          {item.number}. {item.title}
                        </span>
                        {isChecked && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            تمت دراسته
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-siraj-text leading-relaxed">
                        {item.detailedExplanation}
                      </p>
                      <p className="text-xs text-siraj-muted pt-1">
                        <strong>تذكير: </strong>
                        {item.reminder}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* WORKSPACE B: Interactive Maliki Fiqh Guide */}
        {activeTool === 'fiqh-guide' && (
          <section
            className="card-surface p-6 sm:p-8 bg-white space-y-6"
            data-testid="maliki-fiqh-guide-tool"
          >
            <div className="border-b border-siraj-sage pb-4">
              <span className="badge-emerald mb-2">دليل فقه العبادات (المذهب المالكي)</span>
              <h2 className="text-2xl font-extrabold text-siraj-emerald">
                دليل الفقه المالكي التفاعلي للمبتدئين
              </h2>
              <p className="text-sm text-siraj-muted mt-1">
                اختر الباب الفقهي لاستعراض محاوره المنهجية والوصول إلى الدروس والاختبارات المتاحة.
              </p>
            </div>

            {/* Non-fatwa disclaimer */}
            <div className="p-4 rounded-xl bg-siraj-cream border border-siraj-sage text-xs sm:text-sm text-siraj-text flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-siraj-gold-dark shrink-0 mt-0.5" />
              <p>
                <strong>ضابط منهجي: </strong>
                يعرض هذا الدليل القواعد التعليمية العامّة في المذهب المالكي من المتون المعتمدة، ولا يُصدر فتاوى فردية أو أحكاماً خاصة بعبادة شخص معيّن بناءً على مدخلات آلية.
              </p>
            </div>

            {/* Topic Selector Tabs */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'wudu', label: 'الوضوء (متاح الآن)', available: true },
                { id: 'purification', label: 'الطهارة وأقسام المياه (قريبًا)', available: false },
                { id: 'salah', label: 'الصلاة وأحكامها (قريبًا)', available: false },
                { id: 'fasting', label: 'الصيام (قريبًا)', available: false },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedFiqhTopic(tab.id as typeof selectedFiqhTopic)}
                  className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    selectedFiqhTopic === tab.id
                      ? 'bg-siraj-emerald text-white shadow-sm'
                      : 'bg-siraj-cream text-siraj-text hover:bg-siraj-sage'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {selectedFiqhTopic === 'wudu' ? (
              <div className="p-6 rounded-2xl bg-siraj-cream/50 border border-siraj-sage space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="badge-gold mb-1">الوحدة المتاحة في الإصدار الأول</span>
                    <h3 className="text-xl font-extrabold text-siraj-emerald">
                      باب الوضوء: الفرائض السبعة والتمييز بينها وبين السنن
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href="/learn/maliki-wudu-obligations"
                      className="btn-primary text-xs sm:text-sm py-2.5 px-4"
                    >
                      <span>دراسة الدرس الكامل</span>
                      <ArrowLeft className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setActiveTool('quiz')}
                      className="btn-secondary text-xs sm:text-sm py-2.5 px-4"
                    >
                      اختبر نفسك في الوضوء
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-xl bg-white border border-siraj-sage">
                    <h4 className="font-bold text-siraj-emerald mb-2 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-siraj-gold-dark" />
                      فرائض الوضوء السبعة (الأركان)
                    </h4>
                    <ol className="list-decimal list-inside space-y-1 text-sm text-siraj-text">
                      <li>النية (قصد أداء الوضوء بالقلب)</li>
                      <li>غسل الوجه كاملاً ضمن حدوده الشرعية</li>
                      <li>غسل اليدين إلى المرفقين (مع إدخالهما)</li>
                      <li>مسح جميع الرأس</li>
                      <li>غسل الرجلين إلى الكعبين (مع إدخالهما)</li>
                      <li>الدلك (إمرار اليد على العضو أثناء غسله)</li>
                      <li>الفور / الموالاة (متابعة الأفعال دون فصل طويل)</li>
                    </ol>
                  </div>

                  <div className="p-4 rounded-xl bg-white border border-siraj-sage">
                    <h4 className="font-bold text-siraj-emerald mb-2">
                      من سنن الوضوء في متن الأخضري
                    </h4>
                    <ul className="list-disc list-inside space-y-1 text-sm text-siraj-text">
                      <li>غسل اليدين إلى الكوعين في أول الوضوء</li>
                      <li>المضمضة</li>
                      <li>الاستنشاق والاستنثار</li>
                      <li>ردّ مسح الرأس</li>
                      <li>مسح الأذنين وتجديد الماء لهما</li>
                      <li>ترتيب الفرائض</li>
                    </ul>
                    <p className="text-xs text-siraj-muted mt-3">
                      المصدر: مختصر الأخضري في العبادات على مذهب الإمام مالك.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-siraj-cream/40 border border-siraj-sage text-center space-y-3">
                <h3 className="text-lg font-extrabold text-siraj-emerald">
                  هذا الباب الفقهي قيد الإعداد والمراجعة العلمية
                </h3>
                <p className="text-sm text-siraj-muted max-w-lg mx-auto">
                  يجري إعداد الشرح المبسّط والملخّص التفاعلي لهذا الباب بالاعتماد على المتون المالكية المعتمدة، وسيُتاح فور استكمال المراجعة الشرعية.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedFiqhTopic('wudu')}
                    className="btn-secondary text-xs py-2 px-4"
                  >
                    العودة إلى باب الوضوء المتاح حالياً
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* WORKSPACE C: Islamic Learning Quiz Tool */}
        {activeTool === 'quiz' && (
          <section data-testid="islamic-quiz-tool">
            <QuizEngine
              lessonSlug="maliki-wudu-obligations"
              lessonTitle="فرائض الوضوء السبعة في المذهب المالكي"
              categorySlug="maliki-fiqh"
              questions={wuduQuizQuestions}
            />
          </section>
        )}
      </div>
    </div>
  );
}
