import { useState, useEffect } from 'react';
import { BookOpen, AlertCircle } from 'lucide-react';
import LessonHeading from './LessonHeading';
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
      <LessonHeading lesson={lesson} />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-12">
        <LessonWorkspace lesson={lesson} previousLesson={null} nextLesson={null}>
          {renderSimpleMarkdown(lesson.bodyMarkdown)}
        </LessonWorkspace>
      </div>
    </div>
  );
}
