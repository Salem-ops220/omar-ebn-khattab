import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import AuthClient from '@/components/auth/AuthClient';
import AuthCallbackClient from '@/components/auth/AuthCallbackClient';
import AdminDashboardClient from '@/components/tools/AdminDashboardClient';
import {
  saveSupabaseCredentialsToBrowser,
  clearSupabaseCredentialsFromBrowser,
  getCurrentUserProfile,
  sanitizeNextPath,
  signOutUser,
} from '@/lib/supabase';

const MOCK_SUPABASE_URL = 'https://mock-project.supabase.co';
const MOCK_ANON_KEY = 'sb_publishable_mock_key_for_tests';

function mockJsonResponse(body: unknown, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

describe('Sign-Up, Email Verification, Callback & Role Security', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    saveSupabaseCredentialsToBrowser(MOCK_SUPABASE_URL, MOCK_ANON_KEY);
    window.history.replaceState({}, '', '/login?tab=signup');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearSupabaseCredentialsFromBrowser();
    vi.restoreAllMocks();
  });

  it('1. Validates sign-up form inline, toggles password visibility, and prevents invalid submission', async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    render(<AuthClient />);

    // Pre-signup Arabic verification notice is visible
    expect(screen.getByTestId('signup-verification-notice').textContent).toContain(
      'بعد إنشاء الحساب، سنرسل رسالة إلى بريدك الإلكتروني'
    );

    // Submit empty form -> inline Arabic validation errors, no network call
    fireEvent.click(screen.getByTestId('signup-submit-btn'));
    expect(screen.getByText('يرجى إدخال الاسم الكامل (حرفين على الأقل).')).toBeTruthy();
    expect(screen.getByText('يرجى إدخال البريد الإلكتروني.')).toBeTruthy();
    expect(screen.getByText('يرجى إنشاء كلمة مرور.')).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();

    // Password show/hide toggle works
    const pwdInput = screen.getByLabelText('كلمة المرور') as HTMLInputElement;
    expect(pwdInput.type).toBe('password');
    fireEvent.click(screen.getByLabelText('إظهار كلمة المرور'));
    expect(pwdInput.type).toBe('text');

    // Mismatched confirm password
    fireEvent.change(screen.getByLabelText('الاسم الكامل'), { target: { value: 'طالب تجريبي' } });
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'), {
      target: { value: 'student@example.test' },
    });
    fireEvent.change(pwdInput, { target: { value: 'secret123' } });
    fireEvent.change(screen.getByLabelText('تأكيد كلمة المرور'), {
      target: { value: 'different123' },
    });
    fireEvent.click(screen.getByTestId('signup-submit-btn'));

    expect(screen.getByText('كلمتا المرور غير متطابقتين.')).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('2. Shows loading state, prevents duplicate submits, and displays "Check your email" without faking a signed-in session', async () => {
    let resolveSignup!: (value: Response) => void;
    const signupPromise = new Promise<Response>((resolve) => {
      resolveSignup = resolve;
    });

    const fetchSpy = vi.fn().mockImplementation((input: string) => {
      if (input.includes('/auth/v1/signup')) {
        return signupPromise;
      }
      if (input.includes('/auth/v1/resend')) {
        return mockJsonResponse({}, true, 200);
      }
      return mockJsonResponse([], true, 200);
    });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    render(<AuthClient />);

    fireEvent.change(screen.getByLabelText('الاسم الكامل'), { target: { value: 'أحمد التونسي' } });
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'), {
      target: { value: 'ahmed@example.test' },
    });
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: 'StrongPass123' } });
    fireEvent.change(screen.getByLabelText('تأكيد كلمة المرور'), {
      target: { value: 'StrongPass123' },
    });

    const submitBtn = screen.getByTestId('signup-submit-btn') as HTMLButtonElement;
    fireEvent.click(submitBtn);

    // Loading state + button disabled to prevent duplicate submissions
    await waitFor(() => {
      expect(submitBtn.disabled).toBe(true);
      expect(submitBtn.textContent).toContain('جاري إنشاء الحساب');
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    // Clicking again while loading does not send a second request
    fireEvent.click(submitBtn);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Verify redirect_to points to /auth/callback?next=%2Fdashboard
    const calledUrl = String(fetchSpy.mock.calls[0][0]);
    expect(calledUrl).toContain('/auth/v1/signup?redirect_to=');
    expect(decodeURIComponent(calledUrl)).toContain('/auth/callback?next=%2Fdashboard');

    // Resolve Supabase signup response WITHOUT access_token (email confirmation required)
    await act(async () => {
      resolveSignup({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            id: 'user-student-1',
            email: 'ahmed@example.test',
            user_metadata: { full_name: 'أحمد التونسي' },
          }),
      } as Response);
    });

    // Dedicated "Check your email" screen appears
    const checkEmailScreen = await screen.findByTestId('check-email-screen');
    expect(checkEmailScreen.textContent).toContain('تحقّق من بريدك الإلكتروني');
    expect(checkEmailScreen.textContent).toContain('ahmed@example.test');
    expect(checkEmailScreen.textContent).toContain('مجلد الرسائل غير المرغوب فيها');

    // Must NOT pretend the user is signed in
    const currentProfile = await getCurrentUserProfile();
    expect(currentProfile).toBeNull();

    // Resend button starts in cooldown
    const resendBtn = screen.getByTestId('resend-verification-btn') as HTMLButtonElement;
    expect(resendBtn.disabled).toBe(true);
    expect(resendBtn.textContent).toContain('يمكنك إعادة الإرسال بعد');

    // Back to login button works
    fireEvent.click(screen.getByTestId('back-to-login-btn'));
    expect(screen.getByTestId('login-submit-btn')).toBeTruthy();
  });

  it('3. Handles valid PKCE callback, establishes persistent student session, redirects to /dashboard, and blocks /admin for student', async () => {
    window.localStorage.setItem('omar_school_pkce_verifier_v1', 'mock-pkce-verifier');

    const fetchSpy = vi.fn().mockImplementation((input: string) => {
      if (input.includes('/auth/v1/token?grant_type=pkce')) {
        return mockJsonResponse({
          access_token: 'jwt-student-access-token',
          refresh_token: 'jwt-student-refresh-token',
          user: {
            id: 'user-student-42',
            email: 'confirmed.student@example.test',
            user_metadata: { full_name: 'الطالب المؤكد' },
          },
        });
      }
      if (input.includes('/rest/v1/profiles?id=eq.user-student-42')) {
        return mockJsonResponse([
          {
            id: 'user-student-42',
            email: 'confirmed.student@example.test',
            full_name: 'الطالب المؤكد',
            role: 'student',
          },
        ]);
      }
      return mockJsonResponse([], true, 200);
    });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const redirectSpy = vi.fn();

    render(
      <AuthCallbackClient
        callbackUrl="http://localhost:4321/auth/callback?code=valid-pkce-code&next=/dashboard"
        onRedirect={redirectSpy}
        redirectDelayMs={20}
      />
    );

    // Success state in Arabic
    const successBox = await screen.findByTestId('callback-success');
    expect(successBox.textContent).toContain(
      'تم تأكيد بريدك الإلكتروني وتسجيل دخولك بنجاح. جارٍ تحويلك إلى حسابك…'
    );

    // Redirects to /dashboard
    await waitFor(() => {
      expect(redirectSpy).toHaveBeenCalledWith('/dashboard');
    });

    // Simulates page refresh on /dashboard: session persists and role remains 'student'
    const refreshedProfile = await getCurrentUserProfile();
    expect(refreshedProfile).not.toBeNull();
    expect(refreshedProfile?.email).toBe('confirmed.student@example.test');
    expect(refreshedProfile?.role).toBe('student');
    expect(refreshedProfile?.accessToken).toBe('jwt-student-access-token');

    // Confirmed student CANNOT access AdminDashboardClient / course builder actions
    render(<AdminDashboardClient />);
    await waitFor(() => {
      expect(
        screen.getByText('لوحة الإدارة مخصّصة لمدير المدرسة والمعلمين فقط')
      ).toBeTruthy();
    });

    await signOutUser();
  });

  it('4. Handles expired/invalid confirmation link and supports resending verification email in Arabic', async () => {
    const fetchSpy = vi.fn().mockImplementation((input: string) => {
      if (input.includes('/auth/v1/resend')) {
        return mockJsonResponse({}, true, 200);
      }
      return mockJsonResponse({}, false, 400);
    });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    render(
      <AuthCallbackClient
        callbackUrl="http://localhost:4321/auth/callback?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired"
      />
    );

    const errorBox = await screen.findByTestId('callback-error');
    expect(errorBox.textContent).toContain(
      'انتهت صلاحية رابط التأكيد أو سبق استخدامه. أرسل رسالة تأكيد جديدة للمتابعة.'
    );

    // Resend verification email from expired-link screen
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني الذي سجّلت به'), {
      target: { value: 'expired.user@example.test' },
    });
    fireEvent.click(screen.getByTestId('callback-resend-btn'));

    const feedback = await screen.findByTestId('callback-resend-feedback');
    expect(feedback.textContent).toContain(
      'أرسلنا رسالة تأكيد جديدة. تحقّق من بريدك الإلكتروني.'
    );
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/auth/v1/resend?redirect_to='),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('5. Blocks external open-redirect attempts in next parameter', () => {
    expect(sanitizeNextPath('/dashboard')).toBe('/dashboard');
    expect(sanitizeNextPath('/courses/maliki-fiqh')).toBe('/courses/maliki-fiqh');
    expect(sanitizeNextPath('https://evil.example/phish')).toBe('/dashboard');
    expect(sanitizeNextPath('//evil.example/phish')).toBe('/dashboard');
    expect(sanitizeNextPath('javascript:alert(1)')).toBe('/dashboard');
    expect(sanitizeNextPath('/\\evil.example')).toBe('/dashboard');
  });
});
