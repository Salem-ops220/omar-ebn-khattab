import { Clock3, GraduationCap, BookOpen, Info } from 'lucide-react';
import type { Lesson } from '@/types';

export default function LessonHeading({lesson}: {lesson: Lesson}) {
  return <>
    <section className="study-heading">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="مسار الدرس" data-testid="lesson-breadcrumb">
          <a href="/">الرئيسية</a> / <a href="/courses">المسارات</a> /
          <a href={`/courses/${lesson.categorySlug}`}>{lesson.category}</a>
        </nav>
        <h1>{lesson.titleAr}</h1>
        <p>{lesson.description}</p>
        <div className="study-meta">
          <span><BookOpen/>{lesson.module}</span>
          <span><GraduationCap/>{lesson.difficulty}</span>
          <span><Clock3/>{lesson.durationMinutes} دقائق</span>
          {lesson.madhhab === 'maliki' && <span>المذهب المالكي</span>}
        </div>
      </div>
    </section>
    {lesson.reviewStatus !== 'approved' &&
      <div className="study-notice" role="status" data-testid="scholarly-review-notice">
        <Info size={17} className="shrink-0"/>
        <span>{lesson.reviewNotice || 'هذا الدرس في مرحلة التجربة وينتظر المراجعة العلمية قبل النشر الرسمي.'} <a href="/editorial-policy">السياسة العلمية</a></span>
      </div>}
  </>;
}
