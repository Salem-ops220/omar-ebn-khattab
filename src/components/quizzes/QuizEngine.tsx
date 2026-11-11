import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpen,
  Award,
  HelpCircle,
  Check,
} from 'lucide-react';
import type { QuizQuestion } from '@/types';
import { evaluateQuizAttempt, type QuizScoreSummary } from '@/lib/quiz';
import { loadProgress, saveQuizScore, toggleLessonCompleted } from '@/lib/progress';

interface QuizEngineProps {
  lessonSlug: string;
  lessonTitle: string;
  categorySlug?: string;
  questions: QuizQuestion[];
  onReviewLesson?: () => void;
}

export default function QuizEngine({
  lessonSlug,
  lessonTitle,
  categorySlug,
  questions,
  onReviewLesson,
}: QuizEngineProps) {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [submittedResult, setSubmittedResult] = useState<QuizScoreSummary | null>(null);
  const [bestScore, setBestScore] = useState<number | null>(null);
  const [attemptsCount, setAttemptsCount] = useState<number>(0);
  const [isLessonCompleted, setIsLessonCompleted] = useState<boolean>(false);
  const [validationMessage, setValidationMessage] = useState<string>('');

  useEffect(() => {
    const progress = loadProgress();
    const savedQuiz = progress.quizResults[lessonSlug];
    if (savedQuiz) {
      setBestScore(savedQuiz.bestScore);
      setAttemptsCount(savedQuiz.attempts);
    }
    setIsLessonCompleted(progress.completedLessons.includes(lessonSlug));
  }, [lessonSlug]);

  const handleSelectOption = (questionId: string, option: string) => {
    if (submittedResult) return; // Lock selections after submission until retry
    setValidationMessage('');
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: option,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const answeredCount = Object.keys(selectedAnswers).length;
    if (answeredCount < questions.length) {
      setValidationMessage(
        `يرجى الإجابة عن جميع الأسئلة (${answeredCount} من ${questions.length}) قبل إرسال النتيجة.`
      );
      return;
    }

    const summary = evaluateQuizAttempt(questions, selectedAnswers);
    setSubmittedResult(summary);

    const updatedProgress = saveQuizScore(lessonSlug, summary.score, summary.total);
    const savedQuiz = updatedProgress.quizResults[lessonSlug];
    if (savedQuiz) {
      setBestScore(savedQuiz.bestScore);
      setAttemptsCount(savedQuiz.attempts);
    }
  };

  const handleRetry = () => {
    setSelectedAnswers({});
    setSubmittedResult(null);
    setValidationMessage('');
  };

  const handleMarkCompleted = () => {
    const updated = toggleLessonCompleted(lessonSlug, categorySlug);
    setIsLessonCompleted(updated.completedLessons.includes(lessonSlug));
  };

  const answeredCount = Object.keys(selectedAnswers).length;

  return (
    <div className="space-y-6" data-testid="quiz-engine">
      {/* Header Banner */}
      <div className="card-surface p-6 border-siraj-sage bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="badge-emerald mb-2">
            <HelpCircle className="w-3.5 h-3.5" />
            اختبار الفهم والاستيعاب
          </span>
          <h3 className="text-xl sm:text-2xl font-bold text-siraj-emerald">
            اختبر نفسك: {lessonTitle}
          </h3>
          <p className="text-sm text-siraj-muted mt-1">
            أسئلة مراجعة مباشرة مبنية على متن الدرس ومصادره الفقهية المعتمدة ({questions.length} أسئلة).
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {bestScore !== null && (
            <div
              className="px-4 py-2.5 rounded-xl bg-siraj-gold-light border border-siraj-gold/40 text-center"
              data-testid="best-score-badge"
            >
              <span className="block text-[11px] font-semibold text-siraj-muted">
                أفضل نتيجة محفوظة
              </span>
              <span className="text-lg font-extrabold text-siraj-emerald-dark">
                {bestScore} / {questions.length}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Result Summary Panel after Submission */}
      {submittedResult && (
        <div
          className="card-surface p-6 sm:p-8 border-2 border-siraj-gold bg-gradient-to-b from-siraj-gold-light/60 to-white"
          data-testid="quiz-result-summary"
          role="region"
          aria-label="نتيجة الاختبار"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-siraj-emerald text-white text-xs font-bold">
                <Award className="w-4 h-4 text-siraj-gold" />
                <span>اكتمل الاختبار بنجاح</span>
              </div>
              <h4 className="text-2xl sm:text-3xl font-extrabold text-siraj-emerald">
                نتيجتك: {submittedResult.score} من {submittedResult.total} (
                {submittedResult.percentage}%)
              </h4>
              <p className="text-sm sm:text-base text-siraj-text leading-relaxed">
                {submittedResult.score === submittedResult.total
                  ? 'ما شاء الله! أصبتَ في جميع الأسئلة واستوعبت الفرائض السبعة والفرق بينها وبين السنن.'
                  : submittedResult.passed
                  ? 'أحسنت! نتيجة طيبة، يمكنك مراجعة التوضيحات الفقهية أسفل كل سؤال لتثبيت المعلومات.'
                  : 'بداية طيبة! ننصحك بمراجعة شرح الدرس والملخّص التفاعلي ثم إعادة المحاولة لتثبيت الفرائض السبعة.'}
              </p>
              <p className="text-xs text-siraj-muted">
                تم حفظ أفضل نتيجة لك محلياً على هذا المتصفح (عدد المحاولات: {attemptsCount}).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {onReviewLesson && (
                <button
                  type="button"
                  onClick={onReviewLesson}
                  className="btn-secondary text-sm py-2.5 px-4"
                  data-testid="review-lesson-btn"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>مراجعة الدرس</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRetry}
                className="btn-primary text-sm py-2.5 px-4"
                data-testid="retry-quiz-btn"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة الاختبار</span>
              </button>

              {!isLessonCompleted && (
                <button
                  type="button"
                  onClick={handleMarkCompleted}
                  className="btn-gold text-sm py-2.5 px-4"
                >
                  <Check className="w-4 h-4" />
                  <span>تحديد الدرس كمكتمل</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Questions Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        {questions.map((q, index) => {
          const selected = selectedAnswers[q.id];
          const evaluation = submittedResult?.evaluations.find((ev) => ev.questionId === q.id);

          return (
            <fieldset
              key={q.id}
              className="card-surface p-6 border border-siraj-sage"
              data-testid={`quiz-question-${index + 1}`}
            >
              <legend className="text-base sm:text-lg font-bold text-siraj-text mb-4 flex items-start gap-3">
                <span className="w-7 h-7 rounded-lg bg-siraj-emerald text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {index + 1}
                </span>
                <span>{q.question}</span>
              </legend>

              <div className="space-y-2.5">
                {q.options.map((option) => {
                  const isChecked = selected === option;
                  const isCorrectOption = option === q.correctAnswer;

                  let optionStyle =
                    'border-siraj-sage bg-siraj-cream/40 hover:bg-siraj-cream hover:border-siraj-emerald/40 text-siraj-text';

                  if (!submittedResult && isChecked) {
                    optionStyle =
                      'border-siraj-emerald bg-siraj-sage/70 text-siraj-emerald-dark font-bold ring-2 ring-siraj-emerald/20';
                  } else if (submittedResult) {
                    if (isCorrectOption) {
                      optionStyle =
                        'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold';
                    } else if (isChecked && !isCorrectOption) {
                      optionStyle = 'border-red-500 bg-red-50 text-red-950 font-semibold';
                    } else {
                      optionStyle = 'border-siraj-sage bg-white opacity-70 text-siraj-muted';
                    }
                  }

                  return (
                    <label
                      key={option}
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${optionStyle}`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name={`question-${q.id}`}
                          value={option}
                          checked={isChecked}
                          disabled={Boolean(submittedResult)}
                          onChange={() => handleSelectOption(q.id, option)}
                          className="w-4 h-4 text-siraj-emerald focus:ring-siraj-gold"
                        />
                        <span className="text-sm sm:text-base">{option}</span>
                      </div>

                      {submittedResult && isCorrectOption && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          إجابة صحيحة
                        </span>
                      )}
                      {submittedResult && isChecked && !isCorrectOption && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                          <XCircle className="w-4 h-4" />
                          إجابتك
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>

              {/* Explanation after submission */}
              {evaluation && (
                <div
                  className={`mt-4 p-4 rounded-xl border text-sm leading-relaxed ${
                    evaluation.isCorrect
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : 'bg-amber-50/80 border-amber-200 text-amber-950'
                  }`}
                  data-testid={`explanation-${q.id}`}
                >
                  <p className="font-bold mb-1">
                    {evaluation.isCorrect
                      ? 'أحسنت! إجابتك صحيحة.'
                      : `الإجابة الصحيحة هي: «${evaluation.correctOption}»`}
                  </p>
                  <p className="text-siraj-text">
                    <strong>التوضيح الفقهي: </strong>
                    {evaluation.explanation}
                  </p>
                </div>
              )}
            </fieldset>
          );
        })}

        {validationMessage && (
          <div
            className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm font-semibold"
            role="alert"
          >
            {validationMessage}
          </div>
        )}

        {!submittedResult && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <span className="text-sm text-siraj-muted">
              تمت الإجابة عن {answeredCount} من {questions.length} أسئلة
            </span>
            <button
              type="submit"
              className="btn-primary w-full sm:w-auto"
              data-testid="submit-quiz-btn"
            >
              تحقّق من الإجابات واحسب النتيجة
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
