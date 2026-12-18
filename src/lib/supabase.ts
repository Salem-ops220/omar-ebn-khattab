import type { Lesson, LessonSource, QuizQuestion, UserLearningProgress } from '@/types';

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
const SUPABASE_PKCE_VERIFIER_KEY = 'omar_school_pkce_verifier_v1';
const LOCAL_DEMO_AUTH_KEY = 'omar_school_demo_auth_v1';
const PROFILE_LOAD_ERROR = 'تعذّر تحميل صلاحيات حسابك. يرجى المحاولة مجدداً.';
const SESSION_REFRESH_ERROR = 'تعذّر تجديد جلسة الدخول. يرجى المحاولة مجدداً.';

interface SupabaseSession {
  accessToken: string;
  refreshToken?: string;
  user: Record<string, unknown>;
}

const pendingSessionRefreshes = new Map<string, Promise<SupabaseSession | null>>();

export interface SignUpResult {
  requiresEmailConfirmation: boolean;
  email: string;
  profile: AuthUserProfile | null;
}

export interface AuthCallbackResult {
  ok: boolean;
  profile?: AuthUserProfile;
  redirectTo: string;
  isExpiredOrInvalid?: boolean;
  errorMessageAr?: string;
}

/**
 * Validates that a post-auth redirect target is strictly an internal path on this site.
 * Blocks protocol-relative URLs (//evil.com), external origins (https://...), and backslashes.
 */
export function sanitizeNextPath(next?: string | null, fallback = '/dashboard'): string {
  if (!next || typeof next !== 'string') return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) || trimmed.includes('://')) return fallback;
  if (/[\r\n\0]/.test(trimmed)) return fallback;
  return trimmed;
}

export function buildEmailRedirectUrl(nextPath = '/dashboard'): string {
  const safeNext = sanitizeNextPath(nextPath, '/dashboard');
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://omar-school.tn';
  return `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function generatePkcePair(): Promise<{ verifier: string; challenge: string } | null> {
  if (typeof window === 'undefined' || !window.crypto?.getRandomValues) {
    return null;
  }
  const randomBytes = new Uint8Array(32);
  window.crypto.getRandomValues(randomBytes);
  const verifier = base64UrlEncode(randomBytes);

  if (window.crypto.subtle?.digest) {
    const encoded = new TextEncoder().encode(verifier);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    const challenge = base64UrlEncode(new Uint8Array(digest));
    return { verifier, challenge };
  }

  return null;
}

export function translateSupabaseAuthError(rawMessage?: string): string {
  if (!rawMessage) return 'حدث خطأ غير متوقّع أثناء المصادقة. يرجى المحاولة مجدداً.';
  if (rawMessage === PROFILE_LOAD_ERROR || rawMessage === SESSION_REFRESH_ERROR) return rawMessage;
  const lower = rawMessage.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة. إذا لم يكن لديك حساب بعد، اضغط على «إنشاء حساب جديد».';
  }
  if (lower.includes('email not confirmed')) {
    return 'لم يتم تأكيد بريدك الإلكتروني بعد. افتح رسالة التأكيد في بريدك أو أعد إرسالها.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'هذا البريد الإلكتروني مسجّل لدينا بالفعل. يمكنك تسجيل الدخول أو إعادة إرسال رابط التأكيد.';
  }
  if (lower.includes('password should be at least')) {
    return 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('for security purposes')) {
    return 'تم إرسال عدة طلبات في وقت قصير. يرجى الانتظار قليلاً ثم المحاولة مجدداً.';
  }
  if (
    lower.includes('expired') ||
    lower.includes('invalid') ||
    lower.includes('otp') ||
    lower.includes('access_denied')
  ) {
    return 'انتهت صلاحية رابط التأكيد أو سبق استخدامه. أرسل رسالة تأكيد جديدة للمتابعة.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'تعذّر الاتصال بالخادم. تحقّق من اتصالك بالإنترنت وحاول مجدداً.';
  }
  return 'تعذّر إتمام الطلب حالياً. يرجى المحاولة مجدداً بعد قليل.';
}

function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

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
      url: normalizeSupabaseUrl(envUrl),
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
            url: normalizeSupabaseUrl(String(parsed.url)),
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
    JSON.stringify({ url: normalizeSupabaseUrl(url), anonKey: anonKey.trim() })
  );
  window.dispatchEvent(new CustomEvent('omar:auth-updated'));
}

export function clearSupabaseCredentialsFromBrowser(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.removeItem(SUPABASE_CONFIG_STORAGE_KEY);
  window.localStorage.removeItem(SUPABASE_SESSION_STORAGE_KEY);
  window.dispatchEvent(new CustomEvent('omar:auth-updated'));
}

function getSavedSupabaseSession(): SupabaseSession | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(SUPABASE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.accessToken || !session.user?.id) return null;
    return session;
  } catch {
    return null;
  }
}

function saveSupabaseSession(
  accessToken: string,
  user: Record<string, unknown>,
  refreshToken?: string
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(
    SUPABASE_SESSION_STORAGE_KEY,
    JSON.stringify({ accessToken, refreshToken, user })
  );
}

function clearRejectedSession(session: SupabaseSession): void {
  if (getSavedSupabaseSession()?.accessToken !== session.accessToken) return;
  window.localStorage.removeItem(SUPABASE_SESSION_STORAGE_KEY);
  window.dispatchEvent(new CustomEvent('omar:auth-updated', { detail: null }));
}

function isAccessTokenExpiring(accessToken: string): boolean {
  try {
    const payload = accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload));
    // Read expiry only; roles always come from the server's profiles table.
    return typeof exp === 'number' && exp * 1000 <= Date.now() + 60_000;
  } catch {
    // Legacy or opaque tokens are checked by the API and retried on a 401.
    return false;
  }
}

async function refreshSupabaseSession(session: SupabaseSession): Promise<SupabaseSession | null> {
  const { url, anonKey } = getSupabaseCredentials();
  const key = `${url}:${session.accessToken}`;
  const pending = pendingSessionRefreshes.get(key);
  if (pending) return pending;

  const refresh = async (): Promise<SupabaseSession | null> => {
    // Another tab may already have rotated the refresh token while we waited.
    const current = getSavedSupabaseSession();
    if (current?.accessToken !== session.accessToken || getSupabaseCredentials().url !== url) {
      return current;
    }
    if (!current.refreshToken) {
      clearRejectedSession(current);
      return null;
    }

    let res: Response;
    try {
      res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: current.refreshToken }),
      });
    } catch {
      throw new Error(SESSION_REFRESH_ERROR);
    }

    // Do not restore a signed-out session or overwrite a different account.
    if (getSavedSupabaseSession()?.accessToken !== current.accessToken || getSupabaseCredentials().url !== url) {
      return getSavedSupabaseSession();
    }
    if (!res.ok) {
      if ([400, 401, 403].includes(res.status)) {
        clearRejectedSession(current);
        return null;
      }
      // Keep the refresh token so network outages / rate limits can be retried.
      throw new Error(SESSION_REFRESH_ERROR);
    }
    const data = await res.json().catch(() => ({}));
    if (!data.access_token || !data.refresh_token || data.user?.id !== current.user.id) {
      throw new Error(SESSION_REFRESH_ERROR);
    }
    if (getSavedSupabaseSession()?.accessToken !== current.accessToken || getSupabaseCredentials().url !== url) {
      return getSavedSupabaseSession();
    }
    saveSupabaseSession(data.access_token, data.user, data.refresh_token);
    return getSavedSupabaseSession();
  };

  // Share refreshes across React islands, and across tabs where Web Locks exist.
  const task = (async () => {
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return await navigator.locks.request(`omar:session-refresh:${url}`, refresh);
    }
    return refresh();
  })();
  pendingSessionRefreshes.set(key, task);
  try {
    return await task;
  } finally {
    pendingSessionRefreshes.delete(key);
  }
}

async function getValidSupabaseSession(): Promise<SupabaseSession | null> {
  const session = getSavedSupabaseSession();
  if (session && isAccessTokenExpiring(session.accessToken)) {
    return refreshSupabaseSession(session);
  }
  return session;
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

  saveSupabaseSession(data.access_token, data.user, data.refresh_token);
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
  fullName: string,
  nextPath = '/dashboard'
): Promise<SignUpResult> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    throw new Error('خدمة الحسابات غير مفعّلة حالياً.');
  }

  const cleanEmail = email.trim();
  const redirectTo = buildEmailRedirectUrl(nextPath);

  // Use standard email confirmation redirect (returns #access_token=... or ?token_hash=...)
  // so confirmation links work reliably across different browsers, tabs, and mobile email apps
  // without failing on a missing localStorage PKCE verifier.
  const payload: Record<string, unknown> = {
    email: cleanEmail,
    password,
    data: { full_name: fullName.trim() || cleanEmail.split('@')[0] },
  };

  const res = await fetch(
    `${url}/auth/v1/signup?redirect_to=${encodeURIComponent(redirectTo)}`,
    {
      method: 'POST',
      headers: {
        apikey: anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      translateSupabaseAuthError(data.error_description || data.msg || data.message)
    );
  }

  const token = data.access_token || data.session?.access_token;
  const refreshToken = data.refresh_token || data.session?.refresh_token;
  const userObj = data.user || (data.id ? data : null);

  // Only establish a signed-in session if Supabase actually returned an access_token.
  // When email confirmation is enabled, Supabase returns no session until the email link is clicked.
  if (token && userObj) {
    saveSupabaseSession(token, userObj, refreshToken);
    const profile = await getCurrentUserProfile();
    window.dispatchEvent(new CustomEvent('omar:auth-updated', { detail: profile }));
    return {
      requiresEmailConfirmation: false,
      email: cleanEmail,
      profile,
    };
  }

  return {
    requiresEmailConfirmation: true,
    email: cleanEmail,
    profile: null,
  };
}

export async function resendVerificationEmail(
  email: string,
  nextPath = '/dashboard'
): Promise<void> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    throw new Error('خدمة البريد غير مفعّلة في الوضع المحلي.');
  }

  const cleanEmail = email.trim();
  const redirectTo = buildEmailRedirectUrl(nextPath);

  const res = await fetch(
    `${url}/auth/v1/resend?redirect_to=${encodeURIComponent(redirectTo)}`,
    {
      method: 'POST',
      headers: {
        apikey: anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'signup',
        email: cleanEmail,
      }),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      translateSupabaseAuthError(data.error_description || data.msg || data.message)
    );
  }
}

export async function completeAuthCallbackFromUrl(
  fullUrlString?: string
): Promise<AuthCallbackResult> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  const rawUrl =
    fullUrlString || (typeof window !== 'undefined' ? window.location.href : '');

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl, 'http://localhost');
  } catch {
    return {
      ok: false,
      redirectTo: '/dashboard',
      isExpiredOrInvalid: true,
      errorMessageAr:
        'انتهت صلاحية رابط التأكيد أو سبق استخدامه. أرسل رسالة تأكيد جديدة للمتابعة.',
    };
  }

  const queryParams = parsedUrl.searchParams;
  const hashParams = new URLSearchParams(
    parsedUrl.hash.startsWith('#') ? parsedUrl.hash.slice(1) : parsedUrl.hash
  );
  const redirectTo = sanitizeNextPath(queryParams.get('next'), '/dashboard');

  // 1. Check for Supabase error parameters in query or hash
  const errParam =
    queryParams.get('error') ||
    hashParams.get('error') ||
    queryParams.get('error_code') ||
    hashParams.get('error_code');
  const errDesc =
    queryParams.get('error_description') || hashParams.get('error_description') || '';

  if (errParam) {
    return {
      ok: false,
      redirectTo,
      isExpiredOrInvalid: true,
      errorMessageAr: translateSupabaseAuthError(`${errParam} ${errDesc}`),
    };
  }

  if (!isConfigured) {
    return {
      ok: false,
      redirectTo,
      isExpiredOrInvalid: true,
      errorMessageAr: 'تعذّر التحقّق من رابط التأكيد حالياً.',
    };
  }

  try {
    // 2. PKCE flow (?code=...)
    const code = queryParams.get('code');
    if (code) {
      const verifier =
        typeof window !== 'undefined' && window.localStorage
          ? window.localStorage.getItem(SUPABASE_PKCE_VERIFIER_KEY) || ''
          : '';

      const res = await fetch(`${url}/auth/v1/token?grant_type=pkce`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          auth_code: code,
          code_verifier: verifier,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.access_token || !data.user) {
        return {
          ok: false,
          redirectTo,
          isExpiredOrInvalid: true,
          errorMessageAr:
            'انتهت صلاحية رابط التأكيد أو سبق استخدامه. أرسل رسالة تأكيد جديدة للمتابعة.',
        };
      }

      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(SUPABASE_PKCE_VERIFIER_KEY);
      }
      saveSupabaseSession(data.access_token, data.user, data.refresh_token);
      const profile = await getCurrentUserProfile();
      window.dispatchEvent(new CustomEvent('omar:auth-updated', { detail: profile }));
      if (!profile) {
        throw new Error('تعذّر تحميل بيانات الحساب.');
      }
      return { ok: true, profile, redirectTo };
    }

    // 3. Token Hash flow (?token_hash=...&type=signup|email)
    const tokenHash = queryParams.get('token_hash');
    const verifyType = queryParams.get('type') || 'signup';
    if (tokenHash) {
      const res = await fetch(`${url}/auth/v1/verify`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token_hash: tokenHash,
          type: verifyType,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.access_token || !data.user) {
        return {
          ok: false,
          redirectTo,
          isExpiredOrInvalid: true,
          errorMessageAr:
            'انتهت صلاحية رابط التأكيد أو سبق استخدامه. أرسل رسالة تأكيد جديدة للمتابعة.',
        };
      }

      saveSupabaseSession(data.access_token, data.user, data.refresh_token);
      const profile = await getCurrentUserProfile();
      window.dispatchEvent(new CustomEvent('omar:auth-updated', { detail: profile }));
      if (!profile) {
        throw new Error('تعذّر تحميل بيانات الحساب.');
      }
      return { ok: true, profile, redirectTo };
    }

    // 4. Implicit Hash flow (#access_token=...&refresh_token=...)
    const hashAccessToken = hashParams.get('access_token');
    const hashRefreshToken = hashParams.get('refresh_token') || undefined;
    if (hashAccessToken) {
      const userRes = await fetch(`${url}/auth/v1/user`, {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${hashAccessToken}`,
        },
      });
      const userData = await userRes.json().catch(() => ({}));
      if (!userRes.ok || !userData.id) {
        return {
          ok: false,
          redirectTo,
          isExpiredOrInvalid: true,
          errorMessageAr:
            'انتهت صلاحية رابط التأكيد أو سبق استخدامه. أرسل رسالة تأكيد جديدة للمتابعة.',
        };
      }

      saveSupabaseSession(hashAccessToken, userData, hashRefreshToken);
      const profile = await getCurrentUserProfile();
      window.dispatchEvent(new CustomEvent('omar:auth-updated', { detail: profile }));
      if (!profile) {
        throw new Error('تعذّر تحميل بيانات الحساب.');
      }
      return { ok: true, profile, redirectTo };
    }

    // 5. If the user already has an active session (e.g. refreshed /auth/callback after URL cleanup), treat as confirmed
    const existingProfile = await getCurrentUserProfile().catch(() => null);
    if (existingProfile) {
      return { ok: true, profile: existingProfile, redirectTo };
    }

    // No valid confirmation parameters found
    return {
      ok: false,
      redirectTo,
      isExpiredOrInvalid: true,
      errorMessageAr:
        'انتهت صلاحية رابط التأكيد أو سبق استخدامه. أرسل رسالة تأكيد جديدة للمتابعة.',
    };
  } catch {
    return {
      ok: false,
      redirectTo,
      isExpiredOrInvalid: true,
      errorMessageAr:
        'انتهت صلاحية رابط التأكيد أو سبق استخدامه. أرسل رسالة تأكيد جديدة للمتابعة.',
    };
  }
}

export async function getCurrentUserProfile(): Promise<AuthUserProfile | null> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();

  if (isConfigured) {
    let session = await getValidSupabaseSession();
    if (!session?.accessToken || !session.user) return null;

    try {
      const fetchProfile = (saved: SupabaseSession) => fetch(
        `${url}/rest/v1/profiles?id=eq.${encodeURIComponent(String(saved.user.id))}&select=id,email,full_name,role`,
        {
          cache: 'no-store',
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${saved.accessToken}`,
          },
        }
      );
      let res = await fetchProfile(session);
      if (res.status === 401) {
        session = await refreshSupabaseSession(session);
        if (!session) return null;
        res = await fetchProfile(session);
        if (res.status === 401) {
          clearRejectedSession(session);
          return null;
        }
      }
      if (!res.ok) throw new Error(PROFILE_LOAD_ERROR);
      const rows = await res.json();
      const profile = Array.isArray(rows) ? rows[0] : null;
      if (!profile || profile.id !== session.user.id || !['admin', 'teacher', 'student'].includes(profile.role)) {
        throw new Error(PROFILE_LOAD_ERROR);
      }
      if (getSavedSupabaseSession()?.accessToken !== session.accessToken || getSupabaseCredentials().url !== url) return null;
      const userEmail = String(session.user.email || '');
      const userMeta = (session.user.user_metadata as Record<string, string>) || {};
      return {
        id: profile.id,
        email: profile.email || userEmail,
        fullName: profile.full_name || userMeta.full_name || userEmail.split('@')[0],
        role: profile.role,
        mode: 'supabase',
        accessToken: session.accessToken,
      };
    } catch {
      // A failed role lookup must never masquerade as a real student account.
      throw new Error(PROFILE_LOAD_ERROR);
    }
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
// SUPABASE CLOUD CRUD FOR LESSONS, STORAGE & PROFILES (Works on Vercel!)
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

export function mapSupabaseRowToLesson(row: SupabaseLessonRow): Lesson & { bodyMarkdown: string } {
  return {
    id: row.id,
    slug: row.id,
    titleAr: row.title_ar,
    category: row.category,
    categorySlug: row.category_slug,
    module: row.module,
    madhhab: row.madhhab || undefined,
    difficulty: row.difficulty || 'مبتدئ',
    description: row.description,
    durationMinutes: row.duration_minutes || 5,
    objectives: Array.isArray(row.objectives) ? row.objectives : [],
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    reviewStatus: row.review_status || 'draft',
    reviewNotice: row.review_notice || undefined,
    reviewerName: row.reviewer_name || undefined,
    reviewedAt: row.reviewed_at || undefined,
    published: Boolean(row.published),
    isPreviewDemo: Boolean(row.is_preview_demo),
    tunisianExplanation: row.tunisian_explanation || undefined,
    keyConcepts: row.key_concepts || undefined,
    obligationsSummary: row.obligations_summary || undefined,
    sources: Array.isArray(row.sources) ? row.sources : [],
    quiz: Array.isArray(row.quiz) ? row.quiz : [],
    videoId: row.video_id || undefined,
    videoUrl: row.video_url || undefined,
    audioUrl: row.audio_url || undefined,
    bodyMarkdown: row.content_markdown || '',
  };
}

function buildSupabaseHeaders(
  anonKey: string,
  accessToken?: string,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: anonKey,
    ...(extra || {}),
  };
  // Only attach Authorization Bearer when we have a JWT (logged-in user token or legacy eyJ anon key).
  // New Supabase publishable keys (sb_publishable_...) authenticate via the `apikey` header alone for anon requests.
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else if (anonKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${anonKey}`;
  }
  return headers;
}

export async function fetchLessonsFromSupabase(
  categorySlug?: string
): Promise<(Lesson & { bodyMarkdown: string })[]> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return [];

  const filter = categorySlug
    ? `&category_slug=eq.${encodeURIComponent(categorySlug)}`
    : '';

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(
      `${url}/rest/v1/lessons?select=*${filter}&order=created_at.desc`,
      {
        headers: buildSupabaseHeaders(anonKey, session?.accessToken),
      }
    );
    if (!res.ok) return [];
    const rows: SupabaseLessonRow[] = await res.json();
    return rows.map(mapSupabaseRowToLesson);
  } catch {
    return [];
  }
}

export async function fetchLessonBySlugFromSupabase(
  slug: string
): Promise<(Lesson & { bodyMarkdown: string }) | null> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured || !slug) return null;

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(
      `${url}/rest/v1/lessons?id=eq.${encodeURIComponent(slug)}&select=*&limit=1`,
      {
        headers: buildSupabaseHeaders(anonKey, session?.accessToken),
      }
    );
    if (!res.ok) return null;
    const rows: SupabaseLessonRow[] = await res.json();
    return rows[0] ? mapSupabaseRowToLesson(rows[0]) : null;
  } catch {
    return null;
  }
}

export async function upsertLessonToSupabaseCloud(
  data: Record<string, unknown>,
  contentMarkdown: string
): Promise<{ synced: boolean; error?: string }> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return { synced: false };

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
    const session = await getValidSupabaseSession();
    const res = await fetch(`${url}/rest/v1/lessons`, {
      method: 'POST',
      headers: buildSupabaseHeaders(anonKey, session?.accessToken, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify(row),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return {
        synced: false,
        error:
          errBody.message ||
          'تعذّر الحفظ في جدول lessons على Supabase. تأكد من تسجيل الدخول بصلاحية Admin أو Teacher.',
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

export async function toggleLessonStatusInSupabase(
  slug: string,
  mode: 'approved' | 'preview' | 'draft',
  reviewerName?: string
): Promise<{ ok: boolean; error?: string }> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return { ok: false, error: 'Supabase غير مربوط.' };

  const patchPayload =
    mode === 'approved'
      ? {
          review_status: 'approved',
          published: true,
          is_preview_demo: false,
          reviewer_name: reviewerName || 'اللجنة العلمية بمدرسة عمر بن الخطاب ببسكرة',
          reviewed_at: new Date().toISOString().slice(0, 10),
        }
      : mode === 'preview'
      ? {
          review_status: 'draft',
          published: false,
          is_preview_demo: true,
          review_notice: 'هذا الدرس في مرحلة التجربة وينتظر المراجعة العلمية قبل النشر الرسمي.',
        }
      : {
          review_status: 'draft',
          published: false,
          is_preview_demo: false,
        };

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(`${url}/rest/v1/lessons?id=eq.${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders(anonKey, session?.accessToken, {
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify(patchPayload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.message || 'لا تملك صلاحية تعديل حالة هذا الدرس.' };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'خطأ في الاتصال.' };
  }
}

export async function deleteLessonFromSupabase(
  slug: string
): Promise<{ ok: boolean; error?: string }> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return { ok: false, error: 'Supabase غير مربوط.' };

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(`${url}/rest/v1/lessons?id=eq.${encodeURIComponent(slug)}`, {
      method: 'DELETE',
      headers: buildSupabaseHeaders(anonKey, session?.accessToken),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.message || 'الحذف متاح لمدير المدرسة (Admin) فقط.' };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'خطأ في الاتصال.' };
  }
}

export async function uploadMediaToSupabaseStorage(
  file: File,
  mediaType: 'video' | 'audio'
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return { ok: false, error: 'Supabase غير مربوط.' };

  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
  const folder = mediaType === 'audio' ? 'audio' : 'videos';
  const objectPath = `${folder}/${safeName}`;

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(`${url}/storage/v1/object/school-media/${objectPath}`, {
      method: 'POST',
      headers: buildSupabaseHeaders(anonKey, session?.accessToken, {
        'Content-Type': file.type || 'application/octet-stream',
        'x-upsert': 'true',
      }),
      body: file,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: err.message || 'تعذّر رفع الملف إلى Supabase Storage (تأكد من صلاحية Admin أو Teacher).',
      };
    }
    const publicUrl = `${url}/storage/v1/object/public/school-media/${objectPath}`;
    return { ok: true, url: publicUrl };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'خطأ أثناء رفع الملف.' };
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

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(
      `${url}/rest/v1/profiles?select=id,email,full_name,role&order=created_at.asc`,
      {
        headers: buildSupabaseHeaders(anonKey, session?.accessToken),
      }
    );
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

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders(anonKey, session?.accessToken, {
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify({ role: newRole }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface StudentProgressRecord {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  created_at?: string;
  progress: UserLearningProgress | null;
  progressUpdatedAt?: string;
}

/**
 * Syncs the logged-in user's local progress to Supabase `public.user_progress` in the background.
 * Safe no-op when Supabase is not configured or the visitor is not signed in.
 */
export async function syncUserProgressToSupabase(
  progress: UserLearningProgress
): Promise<boolean> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return false;

  try {
    const session = await getValidSupabaseSession();
    const userId = session?.user?.id ? String(session.user.id) : '';
    if (!session?.accessToken || !userId) return false;

    const res = await fetch(`${url}/rest/v1/user_progress`, {
      method: 'POST',
      headers: buildSupabaseHeaders(anonKey, session.accessToken, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify({
        user_id: userId,
        progress_data: progress,
        updated_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Fetches all registered profiles together with their synced learning progress in 2 parallel queries.
 */
export async function fetchAllStudentsWithProgress(): Promise<StudentProgressRecord[]> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    return [
      {
        id: 'demo-admin',
        email: 'admin@omar-school.tn',
        full_name: 'مدير مدرسة عمر بن الخطاب ببسكرة',
        role: 'admin',
        progress: null,
      },
      {
        id: 'demo-teacher',
        email: 'teacher@omar-school.tn',
        full_name: 'أستاذ الحلقة — مدرسة عمر بن الخطاب',
        role: 'teacher',
        progress: null,
      },
      {
        id: 'demo-student',
        email: 'student@omar-school.tn',
        full_name: 'طالب علم — مدرسة عمر بن الخطاب',
        role: 'student',
        progress: null,
      },
    ];
  }

  try {
    const session = await getValidSupabaseSession();
    if (!session?.accessToken) return [];

    const headers = buildSupabaseHeaders(anonKey, session.accessToken);
    const [profilesRes, progressRes] = await Promise.all([
      fetch(
        `${url}/rest/v1/profiles?select=id,email,full_name,role,created_at&order=created_at.desc`,
        { headers }
      ),
      fetch(`${url}/rest/v1/user_progress?select=user_id,progress_data,updated_at`, { headers }),
    ]);

    if (!profilesRes.ok) return [];
    const profiles: {
      id: string;
      email: string;
      full_name: string;
      role: UserRole;
      created_at?: string;
    }[] = await profilesRes.json();

    const progressMap = new Map<
      string,
      { progress_data: UserLearningProgress; updated_at?: string }
    >();
    if (progressRes.ok) {
      const rows: {
        user_id: string;
        progress_data: UserLearningProgress;
        updated_at?: string;
      }[] = await progressRes.json();
      for (const row of rows) {
        progressMap.set(row.user_id, row);
      }
    }

    return profiles.map((p) => {
      const matched = progressMap.get(p.id);
      return {
        ...p,
        progress: matched?.progress_data || null,
        progressUpdatedAt: matched?.updated_at,
      };
    });
  } catch {
    return [];
  }
}

// ============================================================================
// STUDENT MESSAGES & COURSE RECLAMATIONS (Supabase + Local Fallback)
// ============================================================================

export type ReclamationCategory = 'lesson_error' | 'technical' | 'suggestion' | 'question';
export type ReclamationStatus = 'new' | 'in_review' | 'resolved';

export interface ReclamationItem {
  id: string;
  sender_name: string;
  sender_email?: string | null;
  category: ReclamationCategory;
  lesson_title?: string | null;
  message: string;
  status: ReclamationStatus;
  admin_note?: string | null;
  created_at: string;
}

const LOCAL_RECLAMATIONS_KEY = 'omar_school_local_reclamations_v1';

function loadLocalReclamations(): ReclamationItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_RECLAMATIONS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ReclamationItem[];
  } catch {
    return [];
  }
}

function saveLocalReclamations(items: ReclamationItem[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCAL_RECLAMATIONS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export async function submitReclamation(payload: {
  senderName: string;
  senderEmail?: string;
  category: ReclamationCategory;
  lessonTitle?: string;
  message: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  const row = {
    sender_name: payload.senderName.trim(),
    sender_email: payload.senderEmail?.trim() || null,
    category: payload.category,
    lesson_title: payload.lessonTitle?.trim() || null,
    message: payload.message.trim(),
    status: 'new' as ReclamationStatus,
  };

  if (!isConfigured) {
    const existing = loadLocalReclamations();
    const localItem: ReclamationItem = {
      ...row,
      id: `local-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    saveLocalReclamations([localItem, ...existing]);
    return { ok: true };
  }

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(`${url}/rest/v1/reclamations`, {
      method: 'POST',
      headers: buildSupabaseHeaders(anonKey, session?.accessToken, {
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify(row),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: err.message || 'تعذّر إرسال رسالتك حالياً. يرجى المحاولة لاحقاً.',
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم. تحقّق من اتصالك بالإنترنت.' };
  }
}

export async function fetchAllReclamations(): Promise<ReclamationItem[]> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    return loadLocalReclamations();
  }

  try {
    const session = await getValidSupabaseSession();
    if (!session?.accessToken) return [];

    const res = await fetch(
      `${url}/rest/v1/reclamations?select=*&order=created_at.desc`,
      {
        headers: buildSupabaseHeaders(anonKey, session.accessToken),
      }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function updateReclamationStatus(
  id: string,
  status: ReclamationStatus,
  adminNote?: string
): Promise<boolean> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    const updated = loadLocalReclamations().map((item) =>
      item.id === id ? { ...item, status, admin_note: adminNote ?? item.admin_note } : item
    );
    saveLocalReclamations(updated);
    return true;
  }

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(`${url}/rest/v1/reclamations?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders(anonKey, session?.accessToken, {
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify({
        status,
        ...(adminNote !== undefined ? { admin_note: adminNote } : {}),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteReclamation(id: string): Promise<boolean> {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    saveLocalReclamations(loadLocalReclamations().filter((item) => item.id !== id));
    return true;
  }

  try {
    const session = await getValidSupabaseSession();
    const res = await fetch(`${url}/rest/v1/reclamations?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildSupabaseHeaders(anonKey, session?.accessToken),
    });
    return res.ok;
  } catch {
    return false;
  }
}
