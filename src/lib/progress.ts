import type { UserLearningProgress } from '@/types';
import { syncUserProgressToSupabase } from './supabase';

export const PROGRESS_STORAGE_KEY = 'siraj_learning_progress_v1';

export function createDefaultProgress(): UserLearningProgress {
  return {
    version: 1,
    completedLessons: [],
    startedCourses: [],
    quizResults: {},
    bookmarkedLessons: [],
    lessonNotes: {},
    wuduChecklistStudied: [],
  };
}

export function loadProgress(): UserLearningProgress {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultProgress();
  }
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw);
    return sanitizeProgressObject(parsed);
  } catch {
    return createDefaultProgress();
  }
}

export function sanitizeProgressObject(input: unknown): UserLearningProgress {
  const defaults = createDefaultProgress();
  if (!input || typeof input !== 'object') {
    return defaults;
  }
  const obj = input as Record<string, unknown>;

  return {
    version: 1,
    completedLessons: Array.isArray(obj.completedLessons)
      ? obj.completedLessons.filter((x): x is string => typeof x === 'string')
      : [],
    startedCourses: Array.isArray(obj.startedCourses)
      ? obj.startedCourses.filter((x): x is string => typeof x === 'string')
      : [],
    lastOpenedLesson:
      obj.lastOpenedLesson &&
      typeof obj.lastOpenedLesson === 'object' &&
      typeof (obj.lastOpenedLesson as Record<string, unknown>).slug === 'string' &&
      typeof (obj.lastOpenedLesson as Record<string, unknown>).titleAr === 'string'
        ? {
            slug: String((obj.lastOpenedLesson as Record<string, unknown>).slug),
            titleAr: String((obj.lastOpenedLesson as Record<string, unknown>).titleAr),
            categorySlug: String(
              (obj.lastOpenedLesson as Record<string, unknown>).categorySlug || 'maliki-fiqh'
            ),
            openedAt: String(
              (obj.lastOpenedLesson as Record<string, unknown>).openedAt || new Date().toISOString()
            ),
          }
        : undefined,
    quizResults:
      obj.quizResults && typeof obj.quizResults === 'object'
        ? (obj.quizResults as UserLearningProgress['quizResults'])
        : {},
    bookmarkedLessons: Array.isArray(obj.bookmarkedLessons)
      ? obj.bookmarkedLessons.filter((x): x is string => typeof x === 'string')
      : [],
    lessonNotes:
      obj.lessonNotes && typeof obj.lessonNotes === 'object'
        ? (obj.lessonNotes as UserLearningProgress['lessonNotes'])
        : {},
    wuduChecklistStudied: Array.isArray(obj.wuduChecklistStudied)
      ? obj.wuduChecklistStudied.filter((x): x is string => typeof x === 'string')
      : [],
  };
}

export function saveProgress(progress: UserLearningProgress): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    window.dispatchEvent(new CustomEvent('siraj:progress-updated', { detail: progress }));
    // Non-blocking background sync to Supabase when user is signed in
    void syncUserProgressToSupabase(progress);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function recordLessonOpened(
  slug: string,
  titleAr: string,
  categorySlug: string
): UserLearningProgress {
  const current = loadProgress();
  const startedCourses = current.startedCourses.includes(categorySlug)
    ? current.startedCourses
    : [...current.startedCourses, categorySlug];

  const updated: UserLearningProgress = {
    ...current,
    startedCourses,
    lastOpenedLesson: {
      slug,
      titleAr,
      categorySlug,
      openedAt: new Date().toISOString(),
    },
  };
  saveProgress(updated);
  return updated;
}

export function toggleLessonCompleted(
  slug: string,
  categorySlug?: string
): UserLearningProgress {
  const current = loadProgress();
  const isCompleted = current.completedLessons.includes(slug);
  const completedLessons = isCompleted
    ? current.completedLessons.filter((id) => id !== slug)
    : [...current.completedLessons, slug];

  const startedCourses =
    categorySlug && !current.startedCourses.includes(categorySlug)
      ? [...current.startedCourses, categorySlug]
      : current.startedCourses;

  const updated: UserLearningProgress = {
    ...current,
    completedLessons,
    startedCourses,
  };
  saveProgress(updated);
  return updated;
}

export function toggleLessonBookmark(slug: string): UserLearningProgress {
  const current = loadProgress();
  const isBookmarked = current.bookmarkedLessons.includes(slug);
  const bookmarkedLessons = isBookmarked
    ? current.bookmarkedLessons.filter((id) => id !== slug)
    : [...current.bookmarkedLessons, slug];

  const updated: UserLearningProgress = {
    ...current,
    bookmarkedLessons,
  };
  saveProgress(updated);
  return updated;
}

export function saveLessonNote(slug: string, content: string): UserLearningProgress {
  const current = loadProgress();
  const updated: UserLearningProgress = {
    ...current,
    lessonNotes: {
      ...current.lessonNotes,
      [slug]: {
        content,
        updatedAt: new Date().toISOString(),
      },
    },
  };
  saveProgress(updated);
  return updated;
}

export function saveQuizScore(
  lessonSlug: string,
  score: number,
  total: number
): UserLearningProgress {
  const current = loadProgress();
  const existing = current.quizResults[lessonSlug];
  const bestScore = existing ? Math.max(existing.bestScore, score) : score;
  const attempts = existing ? existing.attempts + 1 : 1;

  const updated: UserLearningProgress = {
    ...current,
    quizResults: {
      ...current.quizResults,
      [lessonSlug]: {
        lastScore: score,
        bestScore,
        total,
        attempts,
        lastAttemptAt: new Date().toISOString(),
      },
    },
  };
  saveProgress(updated);
  return updated;
}

export function toggleWuduChecklistItem(obligationId: string): UserLearningProgress {
  const current = loadProgress();
  const exists = current.wuduChecklistStudied.includes(obligationId);
  const wuduChecklistStudied = exists
    ? current.wuduChecklistStudied.filter((id) => id !== obligationId)
    : [...current.wuduChecklistStudied, obligationId];

  const updated: UserLearningProgress = {
    ...current,
    wuduChecklistStudied,
  };
  saveProgress(updated);
  return updated;
}

export function exportProgressAsJson(): string {
  const current = loadProgress();
  return JSON.stringify(current, null, 2);
}

export function importProgressFromJson(jsonString: string): {
  success: boolean;
  progress?: UserLearningProgress;
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object') {
      return { success: false, error: 'ملف البيانات غير صالح.' };
    }
    const sanitized = sanitizeProgressObject(parsed);
    saveProgress(sanitized);
    return { success: true, progress: sanitized };
  } catch {
    return { success: false, error: 'تعذّر قراءة ملف JSON. تأكد من صحة صيغة الملف.' };
  }
}

export function clearAllProgress(): UserLearningProgress {
  const fresh = createDefaultProgress();
  saveProgress(fresh);
  return fresh;
}
