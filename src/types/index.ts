export type ReviewStatus = 'draft' | 'in_review' | 'approved';

export type Madhhab = 'maliki';

export interface LessonSource {
  title: string;
  author?: string;
  url?: string;
  reference?: string;
  note?: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface ObligationItem {
  number: number;
  id: string;
  title: string;
  shortDesc: string;
  detailedExplanation: string;
  reminder: string;
  positionNote: string;
}

export interface Lesson {
  id: string;
  slug: string;
  titleAr: string;
  category: string;
  categorySlug: string;
  module: string;
  order?: number;
  madhhab?: Madhhab;
  difficulty: 'مبتدئ' | 'متوسط' | 'متقدم';
  description: string;
  durationMinutes: number;
  featuredImage?: string;
  objectives: string[];
  keywords: string[];
  reviewStatus: ReviewStatus;
  reviewNotice?: string;
  reviewerName?: string;
  reviewedAt?: string;
  published: boolean;
  isPreviewDemo?: boolean;
  tunisianExplanation?: {
    title: string;
    content: string;
    disclaimer: string;
  };
  keyConcepts?: {
    term: string;
    definition: string;
  }[];
  obligationsSummary?: ObligationItem[];
  sources: LessonSource[];
  videoId?: string;
  videoUrl?: string;
  audioUrl?: string;
  externalMediaUrl?: string;
  quiz: QuizQuestion[];
}

export interface PlannedLessonItem {
  id: string;
  slug?: string;
  titleAr: string;
  summary: string;
  durationMinutes: number;
  status: 'available' | 'preview' | 'coming_soon';
  module: string;
}

export interface CourseCategory {
  id: string;
  slug: string;
  titleAr: string;
  subtitleAr: string;
  description: string;
  difficulty: 'مبتدئ' | 'مبتدئ إلى متوسط';
  estimatedDuration: string;
  madhhabNote?: string;
  qalunNote?: string;
  iconName: 'book-open' | 'scale' | 'compass' | 'heart-handshake';
  accentColor: string;
  objectives: string[];
  lessons: PlannedLessonItem[];
  references: LessonSource[];
}

export interface QuizAttemptResult {
  lessonSlug: string;
  score: number;
  total: number;
  percentage: number;
  answers: Record<string, string>;
  completedAt: string;
}

export interface UserLearningProgress {
  version: number;
  completedLessons: string[];
  startedCourses: string[];
  lastOpenedLesson?: {
    slug: string;
    titleAr: string;
    categorySlug: string;
    openedAt: string;
  };
  quizResults: Record<
    string,
    {
      lastScore: number;
      bestScore: number;
      total: number;
      attempts: number;
      lastAttemptAt: string;
    }
  >;
  bookmarkedLessons: string[];
  lessonNotes: Record<
    string,
    {
      content: string;
      updatedAt: string;
    }
  >;
  wuduChecklistStudied: string[];
}
