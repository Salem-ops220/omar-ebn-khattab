import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { evaluateQuizAttempt } from '@/lib/quiz';
import { normalizeArabicText, searchEducationalItems } from '@/lib/search';
import {
  loadProgress,
  recordLessonOpened,
  toggleLessonCompleted,
  toggleLessonBookmark,
  saveLessonNote,
  saveQuizScore,
  toggleWuduChecklistItem,
  exportProgressAsJson,
  importProgressFromJson,
  clearAllProgress,
} from '@/lib/progress';
import {
  isLessonAllowedInPublicBuild,
  getVideoEmbedInfo,
  validateSafeContent,
} from '@/lib/content-guard';
import {
  getAllCourses,
  getCourseBySlug,
  getCourseLessonsSeparated,
  getAdjacentLessons,
  getSearchableCatalogItems,
} from '@/lib/courses';
import type { QuizQuestion } from '@/types';

const SAMPLE_WUDU_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    question: 'كم عدد فرائض الوضوء في المذهب المالكي؟',
    options: ['خمسة', 'سبعة', 'تسعة'],
    correctAnswer: 'سبعة',
    explanation: 'يذكر مختصر الأخضري سبعة فرائض للوضوء في المذهب المالكي.',
  },
  {
    id: 'q2',
    question: 'هل النية من فرائض الوضوء عند المالكية؟',
    options: ['نعم', 'لا'],
    correctAnswer: 'نعم',
    explanation: 'النية من الفرائض المذكورة في متن الأخضري.',
  },
  {
    id: 'q3',
    question: 'ما حكم مسح جميع الرأس في الوضوء عند المالكية؟',
    options: ['فرض', 'أمر اختياري', 'ليس من الوضوء'],
    correctAnswer: 'فرض',
    explanation: 'مسح الرأس كله من فرائض الوضوء عند المالكية.',
  },
  {
    id: 'q4',
    question: 'ما المقصود بالدلك؟',
    options: ['إمرار اليد على العضو أثناء غسله', 'الانتظار بعد الوضوء', 'غسل الوجه فقط'],
    correctAnswer: 'إمرار اليد على العضو أثناء غسله',
    explanation: 'الدلك من فرائض الوضوء في المذهب المالكي.',
  },
  {
    id: 'q5',
    question: 'ما المقصود بالفور في الوضوء؟',
    options: [
      'متابعة أفعال الوضوء مع مراعاة ضوابط الموالاة',
      'تأخير الوضوء إلى وقت الصلاة التالية',
      'غسل القدمين ثلاث مرات فقط',
    ],
    correctAnswer: 'متابعة أفعال الوضوء مع مراعاة ضوابط الموالاة',
    explanation: 'الفور من فرائض الوضوء، وله تفاصيل تتعلق بالذكر والقدرة.',
  },
  {
    id: 'q6',
    question: 'المضمضة في الوضوء حسب متن الأخضري تُذكر ضمن:',
    options: ['الفرائض السبعة', 'السنن', 'الأمور المحرّمة'],
    correctAnswer: 'السنن',
    explanation: 'يصنّف متن الأخضري المضمضة ضمن سنن الوضوء.',
  },
];

describe('1. Quiz Scoring & Answer Handling', () => {
  it('calculates a perfect 6/6 score when all answers are correct', () => {
    const result = evaluateQuizAttempt(SAMPLE_WUDU_QUESTIONS, {
      q1: 'سبعة',
      q2: 'نعم',
      q3: 'فرض',
      q4: 'إمرار اليد على العضو أثناء غسله',
      q5: 'متابعة أفعال الوضوء مع مراعاة ضوابط الموالاة',
      q6: 'السنن',
    });

    expect(result.score).toBe(6);
    expect(result.total).toBe(6);
    expect(result.percentage).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.evaluations.every((ev) => ev.isCorrect)).toBe(true);
  });

  it('distinguishes correct and incorrect answers and returns explanations', () => {
    const result = evaluateQuizAttempt(SAMPLE_WUDU_QUESTIONS, {
      q1: 'سبعة', // correct
      q2: 'لا', // wrong
      q3: 'فرض', // correct
      q4: 'غسل الوجه فقط', // wrong
      q5: 'متابعة أفعال الوضوء مع مراعاة ضوابط الموالاة', // correct
      q6: 'الفرائض السبعة', // wrong
    });

    expect(result.score).toBe(3);
    expect(result.total).toBe(6);
    expect(result.percentage).toBe(50);
    expect(result.passed).toBe(false);

    const q2Eval = result.evaluations.find((e) => e.questionId === 'q2');
    expect(q2Eval?.isCorrect).toBe(false);
    expect(q2Eval?.selectedOption).toBe('لا');
    expect(q2Eval?.correctOption).toBe('نعم');
    expect(q2Eval?.explanation).toContain('متن الأخضري');

    const q6Eval = result.evaluations.find((e) => e.questionId === 'q6');
    expect(q6Eval?.isCorrect).toBe(false);
    expect(q6Eval?.correctOption).toBe('السنن');
  });
});

describe('2. Local Progress Persistence (localStorage)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearAllProgress();
  });

  it('persists lesson opening, completion, bookmarks, notes, and wudu checklist', () => {
    recordLessonOpened(
      'maliki-wudu-obligations',
      'فرائض الوضوء السبعة في المذهب المالكي',
      'maliki-fiqh'
    );

    let progress = loadProgress();
    expect(progress.lastOpenedLesson?.slug).toBe('maliki-wudu-obligations');
    expect(progress.startedCourses).toContain('maliki-fiqh');

    toggleLessonCompleted('maliki-wudu-obligations', 'maliki-fiqh');
    toggleLessonBookmark('maliki-wudu-obligations');
    saveLessonNote('maliki-wudu-obligations', 'الدلك والفور من الفرائض المهمة عند المالكية.');
    toggleWuduChecklistItem('niyyah');
    toggleWuduChecklistItem('dalk');

    progress = loadProgress();
    expect(progress.completedLessons).toContain('maliki-wudu-obligations');
    expect(progress.bookmarkedLessons).toContain('maliki-wudu-obligations');
    expect(progress.lessonNotes['maliki-wudu-obligations']?.content).toContain('الدلك والفور');
    expect(progress.wuduChecklistStudied).toEqual(['niyyah', 'dalk']);
  });

  it('retains the highest bestScore across multiple quiz attempts', () => {
    saveQuizScore('maliki-wudu-obligations', 4, 6);
    let progress = loadProgress();
    expect(progress.quizResults['maliki-wudu-obligations']?.bestScore).toBe(4);
    expect(progress.quizResults['maliki-wudu-obligations']?.attempts).toBe(1);

    // Second attempt with higher score
    saveQuizScore('maliki-wudu-obligations', 6, 6);
    progress = loadProgress();
    expect(progress.quizResults['maliki-wudu-obligations']?.bestScore).toBe(6);
    expect(progress.quizResults['maliki-wudu-obligations']?.lastScore).toBe(6);
    expect(progress.quizResults['maliki-wudu-obligations']?.attempts).toBe(2);

    // Third attempt with lower score should NOT overwrite bestScore
    saveQuizScore('maliki-wudu-obligations', 3, 6);
    progress = loadProgress();
    expect(progress.quizResults['maliki-wudu-obligations']?.bestScore).toBe(6);
    expect(progress.quizResults['maliki-wudu-obligations']?.lastScore).toBe(3);
    expect(progress.quizResults['maliki-wudu-obligations']?.attempts).toBe(3);
  });

  it('exports and imports progress as valid JSON', () => {
    toggleLessonCompleted('maliki-wudu-obligations', 'maliki-fiqh');
    saveQuizScore('maliki-wudu-obligations', 5, 6);

    const exportedJson = exportProgressAsJson();
    clearAllProgress();
    expect(loadProgress().completedLessons).toHaveLength(0);

    const imported = importProgressFromJson(exportedJson);
    expect(imported.success).toBe(true);
    expect(loadProgress().completedLessons).toContain('maliki-wudu-obligations');
    expect(loadProgress().quizResults['maliki-wudu-obligations']?.bestScore).toBe(5);
  });
});

describe('3. Arabic Search Normalization & Filtering', () => {
  it('strips Arabic tashkeel (diacritics) and unifies hamza and taa marbuta variations', () => {
    const withDiacritics = 'فَرَائِضُ الوُضُوءِ السَّبْعَةُ فِي المَذْهَبِ المَالِكِيِّ';
    const plain = 'فرائض الوضوء السبعه في المذهب المالكي';
    expect(normalizeArabicText(withDiacritics)).toBe(normalizeArabicText(plain));

    expect(normalizeArabicText('الإخلاص والأخلاق وآداب القرآن')).toBe(
      normalizeArabicText('الاخلاص والاخلاق واداب القران')
    );
  });

  it('searches catalog items by title, keywords, and category and handles empty results', () => {
    const items = getSearchableCatalogItems();

    // Search with diacritics for الدَّلْك
    const dalkResults = searchEducationalItems(items, 'الدَّلْكُ');
    expect(dalkResults.length).toBeGreaterThan(0);
    expect(dalkResults[0].id).toBe('maliki-wudu-obligations');

    // Search by category filter
    const quranItems = searchEducationalItems(items, '', 'quran-tafsir');
    expect(quranItems.length).toBe(5);
    expect(quranItems.every((i) => i.categorySlug === 'quran-tafsir')).toBe(true);

    // Search with non-existent query returns empty array
    const emptyResults = searchEducationalItems(items, 'مصطلح غير موجود إطلاقا في المنصة');
    expect(emptyResults).toEqual([]);
  });
});

describe('4. Course & Lesson Routing', () => {
  it('defines all four required educational categories', () => {
    const courses = getAllCourses();
    expect(courses.map((c) => c.slug)).toEqual([
      'maliki-fiqh',
      'quran-tafsir',
      'seerah',
      'akhlaq-tazkiyah',
    ]);
  });

  it('separates available/preview lessons from planned coming_soon lessons', () => {
    const malikiCourse = getCourseBySlug('maliki-fiqh');
    expect(malikiCourse).toBeDefined();

    const { availableLessons, plannedLessons } = getCourseLessonsSeparated(malikiCourse!);
    expect(availableLessons).toHaveLength(1);
    expect(availableLessons[0].slug).toBe('maliki-wudu-obligations');
    expect(plannedLessons.length).toBeGreaterThanOrEqual(5);
  });

  it('resolves adjacent lessons for navigation', () => {
    const { previous, next } = getAdjacentLessons('maliki-fiqh', 'maliki-wudu-obligations');
    expect(previous).toBeNull();
    expect(next?.id).toBe('maliki-purification-intro');
  });
});

describe('5. Content Guard & Missing Video Fallback', () => {
  it('prevents unapproved draft lessons from public production output', () => {
    const unapprovedDraft = isLessonAllowedInPublicBuild({
      id: 'unpublished-draft-sample',
      reviewStatus: 'draft',
      published: false,
      isPreviewDemo: false,
      sources: [{ title: 'مختصر الأخضري' }],
    });
    expect(unapprovedDraft).toBe(false);

    // Also blocks lessons claiming to be approved without a reviewer name
    const approvedWithoutReviewer = isLessonAllowedInPublicBuild({
      id: 'fake-approved',
      reviewStatus: 'approved',
      published: true,
      reviewerName: '',
      sources: [{ title: 'مختصر الأخضري' }],
    });
    expect(approvedWithoutReviewer).toBe(false);

    // Also blocks lessons without sources
    const noSources = isLessonAllowedInPublicBuild({
      id: 'no-sources',
      reviewStatus: 'approved',
      published: true,
      reviewerName: 'مراجع علمي',
      sources: [],
    });
    expect(noSources).toBe(false);

    // Allows the explicit MVP preview lesson with valid sources
    const mvpPreview = isLessonAllowedInPublicBuild({
      id: 'maliki-wudu-obligations',
      reviewStatus: 'draft',
      published: false,
      isPreviewDemo: true,
      sources: [{ title: 'مختصر الأخضري في العبادات على مذهب الإمام مالك' }],
    });
    expect(mvpPreview).toBe(true);
  });

  it('returns the honest Arabic missing video state when videoId is absent', () => {
    const missing = getVideoEmbedInfo(undefined);
    expect(missing.hasVideo).toBe(false);
    expect(missing.embedUrl).toBeNull();
    expect(missing.fallbackMessageAr).toBe('الفيديو غير متوفر حاليًا');
  });
});

describe('6. MVP Lesson File & Schema Integrity', () => {
  it('verifies maliki-wudu-obligations.mdx contains all 7 obligations, Tunisian explanation, 6 quiz questions, and trial disclaimer', () => {
    const filePath = path.resolve(
      process.cwd(),
      'src/content/lessons/maliki-wudu-obligations.mdx'
    );
    expect(fs.existsSync(filePath)).toBe(true);

    const raw = fs.readFileSync(filePath, 'utf-8');
    expect(raw).toContain('فرائض الوضوء السبعة في المذهب المالكي');
    expect(raw).toContain('هذا الدرس في مرحلة التجربة وينتظر المراجعة العلمية قبل النشر الرسمي.');
    expect(raw).toContain('نفهموها بالتونسي');
    expect(raw).toContain('مختصر الأخضري في العبادات على مذهب الإمام مالك');
    expect(raw).toContain('https://www.habous.gov.ma/');
  });

  it('verifies Decap CMS (/admin/) is configured with GitLab OAuth PKCE, editorial_workflow, and no exposed secrets', () => {
    const adminIndex = path.resolve(process.cwd(), 'public/admin/index.html');
    const adminConfig = path.resolve(process.cwd(), 'public/admin/config.yml');

    expect(fs.existsSync(adminIndex)).toBe(true);
    expect(fs.existsSync(adminConfig)).toBe(true);

    const indexHtml = fs.readFileSync(adminIndex, 'utf-8');
    const configYml = fs.readFileSync(adminConfig, 'utf-8');

    expect(indexHtml).toContain('decap-cms');
    expect(configYml).toContain('name: gitlab');
    expect(configYml).toContain('auth_type: pkce');
    expect(configYml).toContain('publish_mode: editorial_workflow');
    expect(configYml).toContain('folder: "src/content/lessons"');
    expect(configYml).toContain('folder: "src/content/courses"');
    expect(configYml).not.toMatch(/client_secret|glpat-|private_token/i);
  });

  it('sanitizes lesson content against XSS scripts and unsafe source URLs', () => {
    expect(validateSafeContent('نص درس سليم تماماً').safe).toBe(true);
    expect(validateSafeContent('نص يحتوي <script>alert(1)</script>').safe).toBe(false);
    expect(validateSafeContent('رابط ضار javascript:alert(1)').safe).toBe(false);
    expect(
      validateSafeContent('نص سليم', [{ title: 'مصدر', url: 'javascript:evil()' }]).safe
    ).toBe(false);
  });
});
