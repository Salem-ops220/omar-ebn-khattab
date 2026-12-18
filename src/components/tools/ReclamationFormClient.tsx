import React, { useState, useEffect } from 'react';
import { Send, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import {
  submitReclamation,
  getCurrentUserProfile,
  type ReclamationCategory,
} from '@/lib/supabase';

interface ReclamationFormClientProps {
  defaultLessonTitle?: string;
}

export default function ReclamationFormClient({
  defaultLessonTitle = '',
}: ReclamationFormClientProps) {
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [category, setCategory] = useState<ReclamationCategory>('lesson_error');
  const [lessonTitle, setLessonTitle] = useState(defaultLessonTitle);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lessonParam = params.get('lesson');
    if (lessonParam && !defaultLessonTitle) {
      setLessonTitle(lessonParam);
    }

    getCurrentUserProfile()
      .then((profile) => {
        if (profile) {
          setSenderName((prev) => prev || profile.fullName);
          setSenderEmail((prev) => prev || profile.email);
        }
      })
      .catch(() => {});
  }, [defaultLessonTitle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    if (!senderName.trim() || senderName.trim().length < 2) {
      setFeedback({ type: 'error', text: 'يرجى إدخال اسمك الكامل.' });
      return;
    }
    if (!message.trim() || message.trim().length < 8) {
      setFeedback({ type: 'error', text: 'يرجى كتابة تفاصيل الملاحظة أو الرسالة بوضوح.' });
      return;
    }

    setSubmitting(true);
    const res = await submitReclamation({
      senderName,
      senderEmail,
      category,
      lessonTitle,
      message,
    });
    setSubmitting(false);

    if (res.ok) {
      setFeedback({
        type: 'success',
        text: 'تم إرسال رسالتك بنجاح إلى إدارة مدرسة عمر بن الخطاب ببسكرة. جزاك الله خيراً على حرصك وتعاونك.',
      });
      setMessage('');
    } else {
      setFeedback({
        type: 'error',
        text: res.error || 'تعذّر إرسال الرسالة حالياً. يرجى المحاولة لاحقاً.',
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 bg-white p-5 sm:p-6 rounded-2xl border border-siraj-sage">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="rec-name" className="block text-xs font-bold text-siraj-text mb-1.5">
            الاسم الكامل *
          </label>
          <input
            id="rec-name"
            type="text"
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            placeholder="مثال: أحمد التونسي"
            className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="rec-email" className="block text-xs font-bold text-siraj-text mb-1.5">
            البريد الإلكتروني (اختياري للرد عليك)
          </label>
          <input
            id="rec-email"
            type="email"
            dir="ltr"
            value={senderEmail}
            onChange={(e) => setSenderEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="rec-category" className="block text-xs font-bold text-siraj-text mb-1.5">
            نوع الرسالة / الملاحظة
          </label>
          <select
            id="rec-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ReclamationCategory)}
            className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-bold text-siraj-emerald focus:border-siraj-emerald focus:bg-white focus:outline-none"
          >
            <option value="lesson_error">ملاحظة علمية أو تصحيح في درس</option>
            <option value="technical">مشكلة تقنية (فيديو، صوت، اختبار)</option>
            <option value="suggestion">اقتراح تحسين أو درس جديد</option>
            <option value="question">استفسار عام للمدرسة</option>
          </select>
        </div>

        <div>
          <label htmlFor="rec-lesson" className="block text-xs font-bold text-siraj-text mb-1.5">
            اسم الدرس المعني (إن وجد)
          </label>
          <input
            id="rec-lesson"
            type="text"
            value={lessonTitle}
            onChange={(e) => setLessonTitle(e.target.value)}
            placeholder="مثال: فرائض الوضوء السبعة"
            className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="rec-message" className="block text-xs font-bold text-siraj-text mb-1.5">
          تفاصيل الملاحظة أو الرسالة *
        </label>
        <textarea
          id="rec-message"
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="اكتب ملاحظتك أو الخطأ الذي لاحظته في الدرس مع ذكر الموضع أو المصدر إن أمكن..."
          className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-3.5 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
        />
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-red-50 border-red-300 text-red-950'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary rounded-full px-7 py-3 text-sm font-extrabold disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري الإرسال...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>إرسال الملاحظة إلى إدارة المدرسة</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
