import { COURSES_CATALOG } from '@/content/courses/catalog';
import type { CourseCategory, PlannedLessonItem } from '@/types';
import type { SearchableItem } from './search';

export function getAllCourses(): CourseCategory[] {
  return COURSES_CATALOG;
}

export function getCourseBySlug(slug: string): CourseCategory | undefined {
  return COURSES_CATALOG.find((c) => c.slug === slug);
}

export function getCourseLessonsSeparated(course: CourseCategory): {
  availableLessons: PlannedLessonItem[];
  plannedLessons: PlannedLessonItem[];
} {
  const availableLessons = course.lessons.filter(
    (l) => l.status === 'available' || l.status === 'preview'
  );
  const plannedLessons = course.lessons.filter((l) => l.status === 'coming_soon');
  return { availableLessons, plannedLessons };
}

export function getAdjacentLessons(
  categorySlug: string,
  currentLessonId: string
): {
  previous: PlannedLessonItem | null;
  next: PlannedLessonItem | null;
} {
  const course = getCourseBySlug(categorySlug);
  if (!course) return { previous: null, next: null };

  const idx = course.lessons.findIndex((l) => l.id === currentLessonId || l.slug === currentLessonId);
  if (idx === -1) return { previous: null, next: null };

  const previous = idx > 0 ? course.lessons[idx - 1] : null;
  const next = idx < course.lessons.length - 1 ? course.lessons[idx + 1] : null;

  return { previous, next };
}

export function getSearchableCatalogItems(): SearchableItem[] {
  const items: SearchableItem[] = [];

  for (const course of COURSES_CATALOG) {
    for (const lesson of course.lessons) {
      const extraKeywords: string[] = [course.titleAr, lesson.module];
      if (lesson.id === 'maliki-wudu-obligations') {
        extraKeywords.push(
          'الوضوء',
          'فرائض الوضوء',
          'المذهب المالكي',
          'الطهارة',
          'مختصر الأخضري',
          'الدلك',
          'الفور',
          'النية',
          'غسل الوجه',
          'مسح الرأس'
        );
      }
      items.push({
        id: lesson.id,
        slug: lesson.slug,
        titleAr: lesson.titleAr,
        category: course.titleAr,
        categorySlug: course.slug,
        summary: lesson.summary,
        keywords: extraKeywords,
        status: lesson.status,
        durationMinutes: lesson.durationMinutes,
      });
    }
  }

  return items;
}
