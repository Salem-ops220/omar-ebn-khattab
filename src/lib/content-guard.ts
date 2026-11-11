import type { LessonSource, ReviewStatus } from '@/types';

export interface PublishableLessonCheckInput {
  id: string;
  reviewStatus: ReviewStatus;
  published: boolean;
  isPreviewDemo?: boolean;
  reviewerName?: string;
  sources: LessonSource[];
}

/**
 * Determines whether a lesson is allowed to be built into public routes.
 * Rules:
 * 1. Valid sources are always required (at least 1 non-empty source title).
 * 2. Official public lessons MUST have `reviewStatus === "approved"` AND `published === true` AND a non-empty `reviewerName`.
 * 3. For the MVP demonstration, a lesson explicitly marked `isPreviewDemo: true` is allowed ONLY if it is NOT falsely marked as approved/published without a reviewer, so that it displays the mandatory trial/review disclaimer banner.
 * 4. Ordinary drafts (`reviewStatus !== "approved"` and not `isPreviewDemo`) are strictly blocked from public output.
 */
export function isLessonAllowedInPublicBuild(
  lesson: PublishableLessonCheckInput,
  options: { allowPreviewDemo?: boolean } = { allowPreviewDemo: true }
): boolean {
  // Must have valid sources
  if (!Array.isArray(lesson.sources) || lesson.sources.length === 0) {
    return false;
  }
  const hasValidSource = lesson.sources.every(
    (s) => typeof s.title === 'string' && s.title.trim().length > 0
  );
  if (!hasValidSource) {
    return false;
  }

  // Case 1: Fully approved and published lesson
  if (lesson.reviewStatus === 'approved' && lesson.published === true) {
    if (!lesson.reviewerName || lesson.reviewerName.trim().length === 0) {
      return false;
    }
    return true;
  }

  // Case 2: Explicit MVP educational preview lesson (displays mandatory trial notice)
  if (options.allowPreviewDemo && lesson.isPreviewDemo === true) {
    return true;
  }

  // All other drafts / unapproved lessons are blocked
  return false;
}

export function extractYouTubeId(input?: string): string | null {
  if (!input || input.trim().length === 0) return null;
  const clean = input.trim();

  // Direct 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(clean)) {
    return clean;
  }

  // Full YouTube URL patterns (youtube.com/watch?v=..., youtu.be/..., youtube.com/embed/...)
  const match = clean.match(
    /(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

export function getVideoEmbedInfo(
  videoId?: string,
  videoUrl?: string
): {
  hasVideo: boolean;
  videoType: 'youtube' | 'direct' | 'none';
  embedUrl: string | null;
  directVideoUrl: string | null;
  fallbackMessageAr: string;
} {
  // 1. Check direct video file URL first (e.g. /videos/wudu.mp4 or Cloudflare R2 URL)
  if (videoUrl && videoUrl.trim().length > 0) {
    const cleanUrl = videoUrl.trim();
    // If someone pasted a YouTube link into videoUrl, handle it gracefully as YouTube
    const ytFromUrl = extractYouTubeId(cleanUrl);
    if (ytFromUrl) {
      return {
        hasVideo: true,
        videoType: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytFromUrl}`,
        directVideoUrl: null,
        fallbackMessageAr: '',
      };
    }

    return {
      hasVideo: true,
      videoType: 'direct',
      embedUrl: null,
      directVideoUrl: cleanUrl,
      fallbackMessageAr: '',
    };
  }

  // 2. Check YouTube videoId (or full YouTube URL passed in videoId)
  const ytId = extractYouTubeId(videoId);
  if (ytId) {
    return {
      hasVideo: true,
      videoType: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
      directVideoUrl: null,
      fallbackMessageAr: '',
    };
  }

  return {
    hasVideo: false,
    videoType: 'none',
    embedUrl: null,
    directVideoUrl: null,
    fallbackMessageAr: 'الفيديو غير متوفر حاليًا',
  };
}
