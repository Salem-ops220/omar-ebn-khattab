import { useState } from 'react';
import {
  Download,
  Copy,
  Check,
  Video,
  BookOpen,
  HelpCircle,
  Plus,
  Trash2,
  Sparkles,
  FileCode,
} from 'lucide-react';

interface DraftQuizItem {
  question: string;
  option1: string;
  option2: string;
  option3: string;
  correctAnswer: string;
  explanation: string;
}

export default function CourseBuilderClient() {
  const [slug, setSlug] = useState('tajweed-qalun-intro');
  const [titleAr, setTitleAr] = useState('مدخل إلى أحكام الترتيل برواية قالون عن نافع');
  const [categorySlug, setCategorySlug] = useState('quran-tafsir');
  const [moduleName, setModuleName] = useState('الترتيل والتجويد');
  const [difficulty, setDifficulty] = useState<'مبتدئ' | 'متوسط' | 'متقدم'>('مبتدئ');
  const [durationMinutes, setDurationMinutes] = useState(7);
  const [description, setDescription] = useState(
    'درس تمهيدي لطلبة مدرسة عمر بن الخطاب ببسكرة حول أصول رواية الإمام قالون عن نافع المدني وأهميتها في ترتيل القرآن الكريم.'
  );
  const [videoUrlOrId, setVideoUrlOrId] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [lessonBody, setLessonBody] = useState(
    `## مقدمة الدرس\n\nفي هذا الدرس نتعرّف في **مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله ببسكرة** على المبادئ الأساسية لترتيل كتاب الله عزّ وجلّ وفق رواية الإمام قالون عن نافع المدني.\n\n---\n\n## المحور الأول: فضل ترتيل القرآن الكريم\n\nأمر الله سبحانه وتعالى بترتيل القرآن الكريم فقال جلّ شأنه: (وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا)، والترتيل يعين القارئ على التدبّر وإعطاء كلّ حرف حقّه ومستحقّه.`
  );
  const [tunisianContent, setTunisianContent] = useState(
    'في مدرسة عمر بن الخطاب ببسكرة نتعلّمو كيفاش نقراو القرآن الكريم قراءة صحيحة برواية قالون اللي نقراو بيها في تونس، بشويّة بشويّة وبأسلوب ساهل للمبتدئين.'
  );
  const [sourceTitle, setSourceTitle] = useState(
    'مقررات مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله — بسكرة'
  );
  const [sourceAuthor, setSourceAuthor] = useState('اللجنة العلمية بمدرسة عمر بن الخطاب ببسكرة');
  const [sourceUrl, setSourceUrl] = useState('');
  const [isApproved, setIsApproved] = useState(false);
  const [reviewerName, setReviewerName] = useState('إدارة مدرسة عمر بن الخطاب ببسكرة');
  const [copied, setCopied] = useState(false);

  const [quizList, setQuizList] = useState<DraftQuizItem[]>([
    {
      question: 'ما هي الرواية المعتمدة لتلاوة القرآن الكريم في تونس ومدرسة عمر بن الخطاب ببسكرة؟',
      option1: 'رواية قالون عن نافع المدني',
      option2: 'رواية البزي عن ابن كثير',
      option3: 'رواية الدوري عن الكسائي',
      correctAnswer: 'رواية قالون عن نافع المدني',
      explanation: 'رواية قالون عن نافع المدني هي الرواية المشهورة والمعتمدة في تونس.',
    },
  ]);

  const categoryMap: Record<string, string> = {
    'quran-tafsir': 'القرآن الكريم وتفسيره',
    'maliki-fiqh': 'الفقه المالكي',
    seerah: 'السيرة النبوية',
    'akhlaq-tazkiyah': 'الأخلاق والتزكية',
  };

  const cleanSlug =
    slug
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'new-lesson';

  const isYouTubeId = /^[a-zA-Z0-9_-]{11}$/.test(videoUrlOrId.trim());

  const generateMdxString = () => {
    const categoryTitle = categoryMap[categorySlug] || 'القرآن الكريم وتفسيره';
    const videoLine = videoUrlOrId.trim()
      ? isYouTubeId
        ? `videoId: "${videoUrlOrId.trim()}"\n`
        : `videoUrl: "${videoUrlOrId.trim()}"\n`
      : '';
    const audioLine = audioUrl.trim() ? `audioUrl: "${audioUrl.trim()}"\n` : '';

    const reviewLines = isApproved
      ? `reviewStatus: "approved"\nreviewerName: "${reviewerName.replace(/"/g, '\\"')}"\nreviewedAt: "${new Date().toISOString().slice(0, 10)}"\npublished: true\n`
      : `reviewStatus: "draft"\nreviewNotice: "هذا الدرس في مرحلة التجربة وينتظر المراجعة العلمية قبل النشر الرسمي."\npublished: false\nisPreviewDemo: true\n`;

    const quizYaml = quizList
      .map(
        (q, i) => `  - id: "q${i + 1}"
    question: "${q.question.replace(/"/g, '\\"')}"
    options:
      - "${q.option1.replace(/"/g, '\\"')}"
      - "${q.option2.replace(/"/g, '\\"')}"
      - "${q.option3.replace(/"/g, '\\"')}"
    correctAnswer: "${q.correctAnswer.replace(/"/g, '\\"')}"
    explanation: "${q.explanation.replace(/"/g, '\\"')}"`
      )
      .join('\n');

    return `---
id: "${cleanSlug}"
titleAr: "${titleAr.replace(/"/g, '\\"')}"
category: "${categoryTitle}"
categorySlug: "${categorySlug}"
module: "${moduleName.replace(/"/g, '\\"')}"
${categorySlug === 'maliki-fiqh' ? 'madhhab: "maliki"\n' : ''}difficulty: "${difficulty}"
description: "${description.replace(/"/g, '\\"')}"
durationMinutes: ${durationMinutes}
objectives:
  - "فهم المحاور الأساسية لدرس: ${titleAr.replace(/"/g, '\\"')}."
  - "تطبيق القواعد العملية المذكورة في الدرس والإجابة عن أسئلة المراجعة."
keywords:
  - "${titleAr.replace(/"/g, '\\"')}"
  - "${moduleName.replace(/"/g, '\\"')}"
  - "مدرسة عمر بن الخطاب ببسكرة"
${reviewLines}${videoLine}${audioLine}tunisianExplanation:
  title: "نفهموها بالتونسي"
  content: "${tunisianContent.replace(/"/g, '\\"')}"
  disclaimer: "هذا تلخيص تعليمي مبسّط بالدارجة التونسية لتقريب المعنى، ولا يغني عن التفصيل العلمي المعتمد."
sources:
  - title: "${sourceTitle.replace(/"/g, '\\"')}"
    author: "${sourceAuthor.replace(/"/g, '\\"')}"
${sourceUrl.trim() ? `    url: "${sourceUrl.trim()}"\n` : ''}quiz:
${quizYaml}
---

${lessonBody}
`;
  };

  const mdxOutput = generateMdxString();

  const handleDownloadMdx = () => {
    const blob = new Blob([mdxOutput], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cleanSlug}.mdx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyMdx = async () => {
    try {
      await navigator.clipboard.writeText(mdxOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
    }
  };

  const addQuizQuestion = () => {
    setQuizList((prev) => [
      ...prev,
      {
        question: 'سؤال مراجعة جديد؟',
        option1: 'الخيار الأول',
        option2: 'الخيار الثاني',
        option3: 'الخيار الثالث',
        correctAnswer: 'الخيار الأول',
        explanation: 'توضيح الإجابة الصحيحة من الدرس.',
      },
    ]);
  };

  const removeQuizQuestion = (index: number) => {
    if (quizList.length <= 1) return;
    setQuizList((prev) => prev.filter((_, i) => i !== index));
  };

  const updateQuizQuestion = (index: number, field: keyof DraftQuizItem, value: string) => {
    setQuizList((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" data-testid="course-builder">
      {/* Left Form Column */}
      <div className="lg:col-span-7 space-y-6">
        {/* 1. Basic Metadata */}
        <section className="card-surface p-6 bg-white space-y-4">
          <h2 className="text-xl font-extrabold text-siraj-emerald flex items-center gap-2 border-b border-siraj-sage pb-3">
            <BookOpen className="w-5 h-5 text-siraj-gold-dark" />
            1. بيانات الدرس الأساسية (مدرسة عمر بن الخطاب ببسكرة)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-siraj-text mb-1">
                عنوان الدرس بالعربية
              </label>
              <input
                type="text"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-semibold focus:border-siraj-emerald focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-siraj-text mb-1">
                الرابط المختصر بالإنجليزية (Slug)
              </label>
              <input
                type="text"
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. tajweed-qalun-intro"
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-mono focus:border-siraj-emerald focus:bg-white focus:outline-none"
              />
              <span className="text-[11px] text-siraj-muted">
                سيفتح الدرس على الرابط: <code>/learn/{cleanSlug}</code>
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-siraj-text mb-1">
                المسار التعليمي
              </label>
              <select
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-semibold focus:border-siraj-emerald focus:bg-white focus:outline-none"
              >
                <option value="quran-tafsir">القرآن الكريم وتفسيره وترتيله</option>
                <option value="maliki-fiqh">الفقه المالكي</option>
                <option value="seerah">السيرة النبوية</option>
                <option value="akhlaq-tazkiyah">الأخلاق والتزكية</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-siraj-text mb-1">
                الوحدة / الباب
              </label>
              <input
                type="text"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1">المستوى</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3 py-2.5 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                >
                  <option value="مبتدئ">مبتدئ</option>
                  <option value="متوسط">متوسط</option>
                  <option value="متقدم">متقدم</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1">
                  المدة (دقائق)
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 5)}
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3 py-2.5 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-siraj-text mb-1">
                وصف مختصر للدرس
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 2. Video & Audio Upload Links */}
        <section className="card-surface p-6 bg-white space-y-4">
          <h2 className="text-xl font-extrabold text-siraj-emerald flex items-center gap-2 border-b border-siraj-sage pb-3">
            <Video className="w-5 h-5 text-siraj-gold-dark" />
            2. الفيديو والتسجيل الصوتي (اختياري)
          </h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-siraj-text mb-1">
                رابط الفيديو (رابط يوتيوب، أو مسار ملف محلي مثل <code>/videos/lesson1.mp4</code>)
              </label>
              <input
                type="text"
                dir="ltr"
                value={videoUrlOrId}
                onChange={(e) => setVideoUrlOrId(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... أو /videos/my-video.mp4"
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-mono focus:border-siraj-emerald focus:bg-white focus:outline-none"
              />
              <p className="text-[11px] text-siraj-muted mt-1">
                إذا تركته فارغاً ستظهر عبارة «الفيديو غير متوفر حاليًا» بأمانة علمية. وإذا وضعت ملف MP4 داخل مجلد{' '}
                <code>public/videos/</code> فاكتب مساره هنا.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-siraj-text mb-1">
                رابط التسجيل الصوتي أو التلاوة (اختياري)
              </label>
              <input
                type="text"
                dir="ltr"
                value={audioUrl}
                onChange={(e) => setAudioUrl(e.target.value)}
                placeholder="/audio/recitation.mp3"
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-mono focus:border-siraj-emerald focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 3. Lesson Text & Tunisian Explanation */}
        <section className="card-surface p-6 bg-white space-y-4">
          <h2 className="text-xl font-extrabold text-siraj-emerald flex items-center gap-2 border-b border-siraj-sage pb-3">
            <Sparkles className="w-5 h-5 text-siraj-gold-dark" />
            3. متن وشرح الدرس والتبسيط بالتونسي
          </h2>

          <div>
            <label className="block text-xs font-bold text-siraj-text mb-1">
              نص الدرس الكامل (يدعم عناوين Markdown مثل <code>## عنوان</code>)
            </label>
            <textarea
              rows={8}
              value={lessonBody}
              onChange={(e) => setLessonBody(e.target.value)}
              className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-3.5 text-sm leading-relaxed focus:border-siraj-emerald focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-siraj-text mb-1">
              تبسيط «نفهموها بالتونسي» (للمبتدئين)
            </label>
            <textarea
              rows={3}
              value={tunisianContent}
              onChange={(e) => setTunisianContent(e.target.value)}
              className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
            />
          </div>
        </section>

        {/* 4. Interactive Quiz Builder */}
        <section className="card-surface p-6 bg-white space-y-4">
          <div className="flex items-center justify-between border-b border-siraj-sage pb-3">
            <h2 className="text-xl font-extrabold text-siraj-emerald flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-siraj-gold-dark" />
              4. أسئلة اختبار الدرس ({quizList.length})
            </h2>
            <button
              type="button"
              onClick={addQuizQuestion}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-siraj-emerald text-white text-xs font-bold hover:bg-siraj-emerald-light"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة سؤال</span>
            </button>
          </div>

          <div className="space-y-4">
            {quizList.map((q, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-siraj-sage bg-siraj-cream/30 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-siraj-emerald">
                    السؤال رقم {idx + 1}
                  </span>
                  {quizList.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuizQuestion(idx)}
                      className="text-xs text-red-700 hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      حذف
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={q.question}
                  onChange={(e) => updateQuizQuestion(idx, 'question', e.target.value)}
                  placeholder="نص السؤال"
                  className="w-full rounded-lg border border-siraj-sage bg-white px-3 py-2 text-sm font-bold"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={q.option1}
                    onChange={(e) => updateQuizQuestion(idx, 'option1', e.target.value)}
                    placeholder="الخيار 1"
                    className="rounded-lg border border-siraj-sage bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={q.option2}
                    onChange={(e) => updateQuizQuestion(idx, 'option2', e.target.value)}
                    placeholder="الخيار 2"
                    className="rounded-lg border border-siraj-sage bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={q.option3}
                    onChange={(e) => updateQuizQuestion(idx, 'option3', e.target.value)}
                    placeholder="الخيار 3"
                    className="rounded-lg border border-siraj-sage bg-white px-3 py-1.5 text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-siraj-muted mb-1">
                      الإجابة الصحيحة (اختر من الخيارات الثلاثة)
                    </label>
                    <select
                      value={q.correctAnswer}
                      onChange={(e) => updateQuizQuestion(idx, 'correctAnswer', e.target.value)}
                      className="w-full rounded-lg border border-siraj-sage bg-white px-3 py-1.5 text-xs font-bold text-siraj-emerald"
                    >
                      <option value={q.option1}>{q.option1}</option>
                      <option value={q.option2}>{q.option2}</option>
                      <option value={q.option3}>{q.option3}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-siraj-muted mb-1">
                      تعليل وتوضيح الإجابة
                    </label>
                    <input
                      type="text"
                      value={q.explanation}
                      onChange={(e) => updateQuizQuestion(idx, 'explanation', e.target.value)}
                      className="w-full rounded-lg border border-siraj-sage bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Sources & Review Status */}
        <section className="card-surface p-6 bg-white space-y-4">
          <h2 className="text-xl font-extrabold text-siraj-emerald border-b border-siraj-sage pb-3">
            5. المصدر العلمي والاعتماد
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-siraj-text mb-1">
                عنوان المصدر أو المتن المعتمد
              </label>
              <input
                type="text"
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-siraj-text mb-1">
                المؤلف / الجهة العلمية
              </label>
              <input
                type="text"
                value={sourceAuthor}
                onChange={(e) => setSourceAuthor(e.target.value)}
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isApproved}
              onChange={(e) => setIsApproved(e.target.checked)}
              className="w-4 h-4 rounded text-siraj-emerald"
            />
            <span className="text-xs sm:text-sm font-bold text-siraj-text">
              تمت المراجعة العلمية للدرس في مدرسة عمر بن الخطاب ببسكرة (نشر رسمي معتمد)
            </span>
          </label>

          {isApproved && (
            <div>
              <label className="block text-xs font-bold text-siraj-text mb-1">
                اسم المراجع العلمي / الأستاذ المعتمد
              </label>
              <input
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3 py-2 text-sm"
              />
            </div>
          )}
        </section>
      </div>

      {/* Right Preview & Download Column */}
      <div className="lg:col-span-5 space-y-6">
        <div className="sticky top-24 space-y-6">
          <div className="card-surface p-6 bg-siraj-emerald text-white space-y-4">
            <div className="flex items-center gap-2 text-siraj-gold text-xs font-bold">
              <FileCode className="w-4 h-4" />
              <span>جاهز للحفظ والنشر في الموقع</span>
            </div>
            <h3 className="text-xl font-extrabold">
              تصدير ملف الدرس: <code className="text-siraj-gold">{cleanSlug}.mdx</code>
            </h3>
            <p className="text-xs sm:text-sm text-siraj-sage leading-relaxed">
              بعد ملء بيانات الدرس، اضغط على زر التنزيل أدناه وضع الملف داخل مجلد الدروس في مشروعك:
              <code className="block mt-1 p-2 rounded bg-black/30 text-siraj-gold font-mono text-xs" dir="ltr">
                src/content/lessons/{cleanSlug}.mdx
              </code>
              وسيظهر الدرس فوراً بصفحته الكاملة والاختبار والفيديو على الرابط:{' '}
              <code className="text-white font-bold" dir="ltr">
                /learn/{cleanSlug}
              </code>
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={handleDownloadMdx}
                className="btn-gold flex-1 text-sm py-3 px-4"
              >
                <Download className="w-4 h-4" />
                <span>تنزيل ملف {cleanSlug}.mdx</span>
              </button>

              <button
                type="button"
                onClick={handleCopyMdx}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold py-3 px-4 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-siraj-gold" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'تم النسخ!' : 'نسخ الكود'}</span>
              </button>
            </div>
          </div>

          <div className="card-surface p-5 bg-white space-y-3">
            <h4 className="text-sm font-extrabold text-siraj-emerald">
              معاينة ملف الدرس المولّد (MDX)
            </h4>
            <pre
              dir="ltr"
              className="text-[11px] bg-siraj-cream p-4 rounded-xl border border-siraj-sage overflow-x-auto max-h-96 text-siraj-text font-mono leading-relaxed"
            >
              {mdxOutput}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
