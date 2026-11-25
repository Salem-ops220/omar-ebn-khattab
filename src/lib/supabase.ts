import type { Lesson, LessonSource, QuizQuestion } from '@/types';

export type UserRole = 'admin' | 'teacher' | 'student';

export interface AuthUserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  mode: 'supabase' | 'local_demo';
  accessToken?: string;
}

const SUPABASE_CONFIG_STORAGE_KEY = 'omar_school_supabase_config_v1';
const SUPABASE_SESSION_STORAGE_KEY = 'omar_school_supabase_session_v1';
const LOCAL_DEMO_AUTH_KEY = 'omar_school_demo_auth_v1';

export function getSupabaseCredentials(): {
  url: string;
  anonKey: string;
  isConfigured: boolean;
} {
  let envUrl = '';
  let envKey = '';
  try {
    envUrl =
      (import.meta as unknown as { env?: Record<string, string> }).env?.PUBLIC_SUPABASE_URL || '';
    envKey =
      (import.meta as unknown as { env?: Record<string, string> }).env?.PUBLIC_SUPABASE_ANON_KEY ||
      '';
  } catch {
    // ignore in non-vite environments
  }

  if (
    envUrl &&
    envKey &&
    !envUrl.includes('your-project-id') &&
    !envKey.includes('your-anon-public-key')
  ) {
    return {
      url: envUrl.trim().replace(/\/+$/, ''),
      anonKey: envKey.trim(),
      isConfigured: true,
    };
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(SUPABASE_CONFIG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.url && parsed.anonKey) {
          return {
            url: String(parsed.url).trim().replace(/\/+$/, ''),
            anonKey: String(parsed.anonKey).trim(),
            isConfigured: true,
          };
        }
      }
    } catch {
      // ignore
    }
  }

  return { url: '', anonKey: '', isConfigured: false };
}

export function saveSupabaseCredentialsToBrowser(url: string, anonKey: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(
    SUPABASE_CONFIG_STORAGE_KEY,
    JSON.stringify({ url: url.trim().replace(/\/+$/, ''), anonKey: anonKey.trim() })
  );
  window.dispatchEvent(new CustomEvent('omar:auth-updated'));
}

export function clearSupabaseCredentialsFromBrowser(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.removeItem(SUPABASE_CONFIG_STORAGE_KEY);
  window.localStorage.removeItem(SUPABASE_SESSION_STORAGE_KEY);
  window.dispatchEvent(new CustomEvent('omar:auth-updated'));
}

function getSavedSupabaseSession(): { accessToken: string; user: Record<string, unknown> } | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(SUPABASE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveSupabaseSession(accessToken: string, user: Record<string, unknown>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(
    SUPABASE_SESSION_STORAGE_KEY,
    JSON.stringify({ accessToken, user })
  );
}

// ============================================================================
// SUPABASE AUTH & REST API CLIENT (Zero external dependencies)
// ============================================================================

export async function signInWithSupabaseEmail(
  email: string,
  password: string
): Promise<AuthUserProfile> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    throw new Error('لم يتم ربط Supabase بعد.');
  }

  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: email.trim(), password }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.msg || 'بيانات الدخول غير صحيحة.');
  }

  saveSupabaseSession(data.access_token, data.user);
  const profile = await getCurrentUserProfile();
  window.dispatchEvent(new CustomEvent('omar:auth-updated', { detail: profile }));
  if (!profile) {
    throw new Error('تعذّر تحميل ملف المستخدم.');
  }
  return profile;
}

export async function signUpWithSupabaseEmail(
  email: string,
  password: string,
  fullName: string
): Promise<AuthUserProfile> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    throw new Error('لم يتم ربط Supabase بعد.');
  }

  const res = await fetch(`${url}/auth/v1/signup`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: email.trim(),
      password,
      data: { full_name: fullName.trim() || email.split('@')[0] },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.msg || 'تعذّر إنشاء الحساب.');
  }

  const token = data.access_token || data.session?.access_token;
  const userObj = data.user || data;
  if (token && userObj) {
    saveSupabaseSession(token, userObj);
  }

  const profile =
    (await getCurrentUserProfile()) ||
    ({
      id: String(userObj.id || 'new-user'),
      email: email.trim(),
      fullName: fullName.trim() || email.split('@')[0],
      role: 'student',
      mode: 'supabase',
    } as AuthUserProfile);

  window.dispatchEvent(new CustomEvent('omar:auth-updated', { detail: profile }));
  return profile;
}

export async function getCurrentUserProfile(): Promise<AuthUserProfile | null> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();

  if (isConfigured) {
    const session = getSavedSupabaseSession();
    if (!session?.accessToken || !session.user) return null;

    const userId = String(session.user.id || '');
    const userEmail = String(session.user.email || '');
    const userMeta = (session.user.user_metadata as Record<string, string>) || {};

    try {
      const res = await fetch(
        `${url}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,email,full_name,role`,
        {
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${session.accessToken}`,
          },
        }
      );
      if (res.ok) {
        const rows = await res.json();
        const profile = rows[0];
        if (profile) {
          return {
            id: profile.id,
            email: profile.email || userEmail,
            fullName: profile.full_name || userMeta.full_name || userEmail.split('@')[0],
            role: (profile.role as UserRole) || 'student',
            mode: 'supabase',
            accessToken: session.accessToken,
          };
        }
      }
    } catch {
      // Fallback to session user metadata
    }

    return {
      id: userId,
      email: userEmail,
      fullName: userMeta.full_name || userEmail.split('@')[0] || 'مستخدم',
      role: 'student',
      mode: 'supabase',
      accessToken: session.accessToken,
    };
  }

  // Local Demo Mode fallback when Supabase keys are not yet set
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(LOCAL_DEMO_AUTH_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthUserProfile;
    } catch {
      return null;
    }
  }
  return null;
}

export function loginWithLocalDemoRole(
  role: UserRole,
  customName?: string,
  customEmail?: string
): AuthUserProfile {
  const defaultNames: Record<UserRole, { name: string; email: string }> = {
    admin: {
      name: 'مدير مدرسة عمر بن الخطاب ببسكرة',
      email: 'admin@omar-school.tn',
    },
    teacher: {
      name: 'أستاذ الحلقة — مدرسة عمر بن الخطاب',
      email: 'teacher@omar-school.tn',
    },
    student: {
      name: 'طالب علم — مدرسة عمر بن الخطاب',
      email: 'student@omar-school.tn',
    },
  };

  const profile: AuthUserProfile = {
    id: `demo-${role}`,
    email: customEmail?.trim() || defaultNames[role].email,
    fullName: customName?.trim() || defaultNames[role].name,
    role,
    mode: 'local_demo',
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(LOCAL_DEMO_AUTH_KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent('omar:auth-updated', { detail: profile }));
  }
  return profile;
}

export async function signOutUser(): Promise<void> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  const session = getSavedSupabaseSession();
  if (isConfigured && session?.accessToken) {
    try {
      await fetch(`${url}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${session.accessToken}`,
        },
      });
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(SUPABASE_SESSION_STORAGE_KEY);
    window.localStorage.removeItem(LOCAL_DEMO_AUTH_KEY);
    window.dispatchEvent(new CustomEvent('omar:auth-updated', { detail: null }));
  }
}

export function getRoleLabelAr(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'مدير المدرسة (صلاحيات كاملة)';
    case 'teacher':
      return 'معلّم / أستاذ بالمدرسة (إضافة وتعديل الدروس)';
    case 'student':
      return 'طالب (دراسة الدروس وحفظ التقدّم)';
  }
}

// ============================================================================
// SUPABASE CLOUD SYNC FOR LESSONS & USER PROFILES
// ============================================================================

export interface SupabaseLessonRow {
  id: string;
  title_ar: string;
  category: string;
  category_slug: string;
  module: string;
  madhhab?: 'maliki' | null;
  difficulty: 'مبتدئ' | 'متوسط' | 'متقدم';
  description: string;
  duration_minutes: number;
  objectives: string[];
  keywords: string[];
  content_markdown: string;
  tunisian_explanation?: {
    title: string;
    content: string;
    disclaimer: string;
  } | null;
  key_concepts?: { term: string; definition: string }[] | null;
  obligations_summary?: Lesson['obligationsSummary'] | null;
  sources: LessonSource[];
  quiz: QuizQuestion[];
  video_id?: string | null;
  video_url?: string | null;
  audio_url?: string | null;
  review_status: 'draft' | 'in_review' | 'approved';
  review_notice?: string | null;
  reviewer_name?: string | null;
  reviewed_at?: string | null;
  published: boolean;
  is_preview_demo: boolean;
}

export async function upsertLessonToSupabaseCloud(
  data: Record<string, unknown>,
  contentMarkdown: string
): Promise<{ synced: boolean; error?: string }> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return { synced: false };

  const session = getSavedSupabaseSession();
  const token = session?.accessToken || anonKey;

  const row: SupabaseLessonRow = {
    id: String(data.id),
    title_ar: String(data.titleAr || ''),
    category: String(data.category || ''),
    category_slug: String(data.categorySlug || 'quran-tafsir'),
    module: String(data.module || ''),
    madhhab: (data.madhhab as 'maliki') || null,
    difficulty: (data.difficulty as 'مبتدئ' | 'متوسط' | 'متقدم') || 'مبتدئ',
    description: String(data.description || ''),
    duration_minutes: Number(data.durationMinutes) || 5,
    objectives: (data.objectives as string[]) || [],
    keywords: (data.keywords as string[]) || [],
    content_markdown: contentMarkdown,
    tunisian_explanation:
      (data.tunisianExplanation as SupabaseLessonRow['tunisian_explanation']) || null,
    sources: (data.sources as LessonSource[]) || [],
    quiz: (data.quiz as QuizQuestion[]) || [],
    video_id: data.videoId ? String(data.videoId) : null,
    video_url: data.videoUrl ? String(data.videoUrl) : null,
    audio_url: data.audioUrl ? String(data.audioUrl) : null,
    review_status: (data.reviewStatus as 'draft' | 'in_review' | 'approved') || 'draft',
    review_notice: data.reviewNotice ? String(data.reviewNotice) : null,
    reviewer_name: data.reviewerName ? String(data.reviewerName) : null,
    reviewed_at: data.reviewedAt ? String(data.reviewedAt) : null,
    published: Boolean(data.published),
    is_preview_demo: Boolean(data.isPreviewDemo),
  };

  try {
    const res = await fetch(`${url}/rest/v1/lessons`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify(row),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return {
        synced: false,
        error: errBody.message || 'تعذّر الحفظ في جدول lessons على Supabase.',
      };
    }
    return { synced: true };
  } catch (err) {
    return {
      synced: false,
      error: err instanceof Error ? err.message : 'تعذّر الاتصال بـ Supabase.',
    };
  }
}

export async function fetchAllProfilesFromSupabase(): Promise<
  { id: string; email: string; full_name: string; role: UserRole }[]
> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    return [
      {
        id: 'demo-admin',
        email: 'admin@omar-school.tn',
        full_name: 'مدير مدرسة عمر بن الخطاب ببسكرة',
        role: 'admin',
      },
      {
        id: 'demo-teacher',
        email: 'teacher@omar-school.tn',
        full_name: 'أستاذ الحلقة — مدرسة عمر بن الخطاب',
        role: 'teacher',
      },
      {
        id: 'demo-student',
        email: 'student@omar-school.tn',
        full_name: 'طالب علم — مدرسة عمر بن الخطاب',
        role: 'student',
      },
    ];
  }

  const session = getSavedSupabaseSession();
  const token = session?.accessToken || anonKey;

  try {
    const res = await fetch(`${url}/rest/v1/profiles?select=id,email,full_name,role&order=created_at.asc`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function updateUserRoleInSupabase(
  userId: string,
  newRole: UserRole
): Promise<boolean> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return true;

  const session = getSavedSupabaseSession();
  const token = session?.accessToken || anonKey;

  try {
    const res = await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: newRole }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
