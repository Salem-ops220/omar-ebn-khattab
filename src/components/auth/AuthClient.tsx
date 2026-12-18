import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  UserCheck,
  GraduationCap,
  LogIn,
  UserPlus,
  LogOut,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Mail,
  RefreshCw,
  Info,
  Loader2,
} from 'lucide-react';
import {
  getSupabaseCredentials,
  getCurrentUserProfile,
  signInWithSupabaseEmail,
  signUpWithSupabaseEmail,
  resendVerificationEmail,
  loginWithLocalDemoRole,
  signOutUser,
  getRoleLabelAr,
  translateSupabaseAuthError,
  sanitizeNextPath,
  type AuthUserProfile,
  type UserRole,
} from '@/lib/supabase';

const RESEND_COOLDOWN_SECONDS = 60;

export default function AuthClient() {
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  const [nextPath, setNextPath] = useState<string>('/dashboard');

  // Form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [selectedDemoRole, setSelectedDemoRole] = useState<UserRole>('student');

  // Inline validation errors
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  // Submission & feedback states
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [isSbConfigured, setIsSbConfigured] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Dedicated "Check your email" confirmation screen state
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const refreshState = async () => {
    const creds = getSupabaseCredentials();
    setIsSbConfigured(creds.isConfigured);
    try {
      const profile = await getCurrentUserProfile();
      setUser(profile);
      setProfileError(null);
    } catch (err) {
      setUser(null);
      setProfileError(err instanceof Error ? err.message : 'تعذّر تحميل صلاحيات حسابك.');
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam === 'signup') {
      setActiveTab('signup');
    }
    const nextParam = params.get('next');
    if (nextParam) {
      setNextPath(sanitizeNextPath(nextParam, '/dashboard'));
    }
    refreshState();
    window.addEventListener('omar:auth-updated', refreshState);
    window.addEventListener('focus', refreshState);
    window.addEventListener('storage', refreshState);
    return () => {
      window.removeEventListener('omar:auth-updated', refreshState);
      window.removeEventListener('focus', refreshState);
      window.removeEventListener('storage', refreshState);
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const validateEmailFormat = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const validateLoginForm = (): boolean => {
    const errors: typeof fieldErrors = {};
    if (!email.trim()) {
      errors.email = 'يرجى إدخال البريد الإلكتروني.';
    } else if (!validateEmailFormat(email)) {
      errors.email = 'صيغة البريد الإلكتروني غير صحيحة.';
    }
    if (!password) {
      errors.password = 'يرجى إدخال كلمة المرور.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateSignUpForm = (): boolean => {
    const errors: typeof fieldErrors = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.fullName = 'يرجى إدخال الاسم الكامل (حرفين على الأقل).';
    }
    if (!email.trim()) {
      errors.email = 'يرجى إدخال البريد الإلكتروني.';
    } else if (!validateEmailFormat(email)) {
      errors.email = 'صيغة البريد الإلكتروني غير صحيحة.';
    }
    if (!password) {
      errors.password = 'يرجى إنشاء كلمة مرور.';
    } else if (password.length < 6) {
      errors.password = 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'يرجى تأكيد كلمة المرور.';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'كلمتا المرور غير متطابقتين.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setMessage(null);
    if (!validateLoginForm()) return;

    const { isConfigured } = getSupabaseCredentials();
    if (!isConfigured) {
      const profile = loginWithLocalDemoRole(
        selectedDemoRole,
        fullName || undefined,
        email || undefined
      );
      setUser(profile);
      setMessage({
        type: 'success',
        text: `تم تسجيل الدخول بنجاح بصلاحية: ${getRoleLabelAr(profile.role)}`,
      });
      return;
    }

    setLoading(true);
    try {
      const profile = await signInWithSupabaseEmail(email, password);
      setUser(profile);
      setMessage({
        type: 'success',
        text: `مرحباً بك ${profile.fullName}! تم تسجيل الدخول بنجاح.`,
      });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const translated = translateSupabaseAuthError(rawMsg);
      setMessage({
        type: 'error',
        text: translated,
      });
      if (rawMsg.toLowerCase().includes('email not confirmed')) {
        setPendingConfirmationEmail(email.trim());
        setResendFeedback(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setMessage(null);
    if (!validateSignUpForm()) return;

    const { isConfigured } = getSupabaseCredentials();
    if (!isConfigured) {
      const profile = loginWithLocalDemoRole(
        selectedDemoRole,
        fullName || undefined,
        email || undefined
      );
      setUser(profile);
      setMessage({
        type: 'success',
        text: `تم إنشاء الحساب وتفعيله بصلاحية: ${getRoleLabelAr(profile.role)}`,
      });
      return;
    }

    setLoading(true);
    try {
      const result = await signUpWithSupabaseEmail(email, password, fullName, nextPath);

      if (result.requiresEmailConfirmation || !result.profile) {
        // Show dedicated "Check your email" screen — never claim user is signed in without a session
        setPendingConfirmationEmail(result.email);
        setResendFeedback(null);
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setPassword('');
        setConfirmPassword('');
      } else {
        setUser(result.profile);
        setMessage({
          type: 'success',
          text: 'تم إنشاء حسابك وتسجيل دخولك بنجاح! مرحباً بك في مدرسة عمر بن الخطاب ببسكرة.',
        });
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'تعذّر إنشاء الحساب حالياً. يرجى المحاولة مجدداً.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!pendingConfirmationEmail || resendLoading || resendCooldown > 0) return;
    setResendLoading(true);
    setResendFeedback(null);
    try {
      await resendVerificationEmail(pendingConfirmationEmail, nextPath);
      setResendFeedback({
        type: 'success',
        text: 'أرسلنا رسالة تأكيد جديدة. تحقّق من بريدك الإلكتروني.',
      });
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setResendFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'تعذّر إعادة إرسال رسالة التأكيد حالياً. حاول مجدداً بعد قليل.',
      });
    } finally {
      setResendLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setPendingConfirmationEmail(null);
    setResendFeedback(null);
    setMessage(null);
    setFieldErrors({});
    setActiveTab('login');
  };

  const passwordHasMinLength = password.length >= 6;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  // DEDICATED "CHECK YOUR EMAIL" SCREEN AFTER SIGNUP
  if (pendingConfirmationEmail) {
    return (
      <div className="max-w-xl mx-auto" data-testid="check-email-screen">
        <div className="card-surface p-7 sm:p-10 bg-white border-2 border-siraj-gold/40 space-y-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-siraj-sage text-siraj-emerald flex items-center justify-center mx-auto shadow-sm">
            <Mail className="w-8 h-8" />
          </div>

          <div className="space-y-3">
            <span className="badge-gold">خطوة أخيرة لتفعيل حسابك</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-siraj-emerald">
              تحقّق من بريدك الإلكتروني
            </h2>
            <p className="text-sm sm:text-base text-siraj-text leading-relaxed">
              أرسلنا رابط تأكيد إلى{' '}
              <strong
                dir="ltr"
                className="inline-block font-mono text-siraj-emerald bg-siraj-cream px-2 py-0.5 rounded-lg border border-siraj-sage"
              >
                {pendingConfirmationEmail}
              </strong>
              . اضغط عليه لتأكيد حسابك والعودة إلى الموقع. إذا لم تجد الرسالة، فتفقّد مجلد الرسائل غير المرغوب فيها.
            </p>
          </div>

          {resendFeedback && (
            <div
              role="status"
              data-testid="resend-feedback"
              className={`p-3.5 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 ${
                resendFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-red-50 border-red-300 text-red-950'
              }`}
            >
              {resendFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
              )}
              <span>{resendFeedback.text}</span>
            </div>
          )}

          <div className="pt-2 space-y-3">
            <button
              type="button"
              onClick={handleResendConfirmation}
              disabled={resendLoading || resendCooldown > 0}
              data-testid="resend-verification-btn"
              className="btn-primary w-full rounded-full py-3.5 text-sm font-extrabold disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {resendLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري إعادة إرسال رسالة التأكيد...</span>
                </>
              ) : resendCooldown > 0 ? (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>يمكنك إعادة الإرسال بعد {resendCooldown} ثانية</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>إعادة إرسال رسالة التأكيد</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleBackToLogin}
              data-testid="back-to-login-btn"
              className="btn-secondary w-full rounded-full py-3 text-sm font-bold"
            >
              العودة إلى تسجيل الدخول
            </button>
          </div>

          <p className="text-xs text-siraj-muted pt-2 border-t border-siraj-sage">
            لا يتم تسجيل دخولك إلا بعد الضغط على رابط التأكيد المرسل إلى بريدك الإلكتروني.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-6" data-testid="auth-client">
      {/* Currently Logged-in User Card */}
      {user && (
        <div className="card-surface p-6 sm:p-8 bg-gradient-to-l from-siraj-emerald to-siraj-emerald-light text-white space-y-5">
          <div className="flex flex-col gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-siraj-gold text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                أنت مسجّل الدخول حالياً
              </span>
              <h2 className="text-2xl font-extrabold text-white">{user.fullName}</h2>
              <p className="text-xs sm:text-sm text-siraj-sage">{user.email}</p>
              <p className="text-xs font-bold text-siraj-gold pt-1">
                الصلاحية: {getRoleLabelAr(user.role)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {(user.role === 'admin' || user.role === 'teacher') && (
                <a href="/admin" className="btn-gold text-xs sm:text-sm py-2.5 px-5 rounded-full">
                  <span>الدخول إلى لوحة الإدارة</span>
                  <ArrowLeft className="w-4 h-4" />
                </a>
              )}
              <a
                href="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
              >
                لوحة تقدّم الطالب
              </a>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  setUser(null);
                  setMessage({ type: 'success', text: 'تم تسجيل الخروج بنجاح.' });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-red-500/20 hover:bg-red-500/35 border border-red-300/30 text-white text-xs font-bold transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {profileError && (
        <div role="alert" data-testid="auth-profile-error" className="p-4 rounded-xl border border-red-300 bg-red-50 text-red-950 space-y-3">
          <p>{profileError}</p>
          <button type="button" onClick={refreshState} className="btn-secondary text-sm">
            إعادة المحاولة
          </button>
        </div>
      )}

      {message && (
        <div
          className={`p-4 rounded-xl border flex items-center gap-3 text-sm font-bold ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-red-50 border-red-300 text-red-950'
          }`}
          role="alert"
          data-testid="auth-feedback-banner"
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Quick 1-Click Role Switcher (Only when running locally without Supabase env keys) */}
      {!isSbConfigured && (
        <section className="card-surface p-6 bg-white space-y-4">
          <div>
            <span className="badge-emerald mb-1">تجربة الصلاحيات الثلاث</span>
            <h3 className="text-lg font-extrabold text-siraj-emerald">
              الدخول السريع حسب الصلاحية
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                const p = loginWithLocalDemoRole('admin');
                setUser(p);
                setMessage({
                  type: 'success',
                  text: 'تم الدخول بصلاحية: مدير المدرسة.',
                });
              }}
              className="p-3.5 rounded-xl border border-siraj-sage hover:border-siraj-emerald bg-siraj-cream/40 text-right space-y-1"
            >
              <ShieldCheck className="w-5 h-5 text-siraj-emerald" />
              <div className="font-extrabold text-sm text-siraj-emerald">مدير المدرسة</div>
            </button>

            <button
              type="button"
              onClick={() => {
                const p = loginWithLocalDemoRole('teacher');
                setUser(p);
                setMessage({
                  type: 'success',
                  text: 'تم الدخول بصلاحية: معلّم بالمدرسة.',
                });
              }}
              className="p-3.5 rounded-xl border border-siraj-sage hover:border-siraj-emerald bg-siraj-cream/40 text-right space-y-1"
            >
              <UserCheck className="w-5 h-5 text-siraj-emerald" />
              <div className="font-extrabold text-sm text-siraj-emerald">معلّم حلقة</div>
            </button>

            <button
              type="button"
              onClick={() => {
                const p = loginWithLocalDemoRole('student');
                setUser(p);
                setMessage({
                  type: 'success',
                  text: 'تم الدخول بصلاحية: طالب علم.',
                });
              }}
              className="p-3.5 rounded-xl border border-siraj-sage hover:border-siraj-emerald bg-siraj-cream/40 text-right space-y-1"
            >
              <GraduationCap className="w-5 h-5 text-siraj-emerald" />
              <div className="font-extrabold text-sm text-siraj-emerald">طالب علم</div>
            </button>
          </div>
        </section>
      )}

      {/* Clean Login / Sign Up Card */}
      <div className="card-surface bg-white overflow-hidden">
        <div className="flex border-b border-siraj-sage bg-siraj-cream/60" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'login'}
            onClick={() => {
              setActiveTab('login');
              setMessage(null);
              setFieldErrors({});
            }}
            data-testid="tab-login"
            className={`flex-1 py-4 px-4 text-sm font-extrabold flex items-center justify-center gap-2 border-b-2 transition-all ${
              activeTab === 'login'
                ? 'border-siraj-emerald text-siraj-emerald bg-white'
                : 'border-transparent text-siraj-muted hover:text-siraj-text'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>تسجيل الدخول</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'signup'}
            onClick={() => {
              setActiveTab('signup');
              setMessage(null);
              setFieldErrors({});
            }}
            data-testid="tab-signup"
            className={`flex-1 py-4 px-4 text-sm font-extrabold flex items-center justify-center gap-2 border-b-2 transition-all ${
              activeTab === 'signup'
                ? 'border-siraj-emerald text-siraj-emerald bg-white'
                : 'border-transparent text-siraj-muted hover:text-siraj-text'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>إنشاء حساب جديد</span>
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {/* TAB 1: LOGIN */}
          {activeTab === 'login' && (
            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-bold text-siraj-text mb-1.5">
                  البريد الإلكتروني
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
                {fieldErrors.email && (
                  <p id="login-email-error" role="alert" className="text-xs font-bold text-red-700 mt-1">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-bold text-siraj-text mb-1.5">
                  كلمة المرور
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    dir="ltr"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 pl-11 pr-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-siraj-muted hover:text-siraj-emerald"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="login-password-error" role="alert" className="text-xs font-bold text-red-700 mt-1">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {!isSbConfigured && (
                <div>
                  <label htmlFor="login-role" className="block text-xs font-bold text-siraj-text mb-1.5">
                    نوع الحساب
                  </label>
                  <select
                    id="login-role"
                    value={selectedDemoRole}
                    onChange={(e) => setSelectedDemoRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-4 py-3 text-sm font-bold text-siraj-emerald"
                  >
                    <option value="admin">مدير المدرسة</option>
                    <option value="teacher">معلّم بالمدرسة</option>
                    <option value="student">طالب علم</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                data-testid="login-submit-btn"
                className="btn-primary w-full rounded-full py-3.5 text-sm font-extrabold mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري تسجيل الدخول...</span>
                  </>
                ) : (
                  <span>تسجيل الدخول</span>
                )}
              </button>
            </form>
          )}

          {/* TAB 2: SIGNUP */}
          {activeTab === 'signup' && (
            <form onSubmit={handleSignUp} noValidate className="space-y-4">
              {/* Clear Pre-Signup Email Verification Notice */}
              <div
                className="p-3.5 rounded-xl bg-siraj-cream border border-siraj-gold/40 flex items-start gap-2.5 text-xs sm:text-sm text-siraj-emerald-dark leading-relaxed"
                data-testid="signup-verification-notice"
              >
                <Info className="w-4 h-4 text-siraj-gold-dark shrink-0 mt-0.5" />
                <p>
                  بعد إنشاء الحساب، سنرسل رسالة إلى بريدك الإلكتروني. افتحها واضغط على رابط التأكيد لإكمال التسجيل.
                </p>
              </div>

              <div>
                <label htmlFor="signup-fullname" className="block text-xs font-bold text-siraj-text mb-1.5">
                  الاسم الكامل
                </label>
                <input
                  id="signup-fullname"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  aria-describedby={fieldErrors.fullName ? 'signup-fullname-error' : undefined}
                  placeholder="مثال: أحمد التونسي"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
                {fieldErrors.fullName && (
                  <p id="signup-fullname-error" role="alert" className="text-xs font-bold text-red-700 mt-1">
                    {fieldErrors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="signup-email" className="block text-xs font-bold text-siraj-text mb-1.5">
                  البريد الإلكتروني
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
                {fieldErrors.email && (
                  <p id="signup-email-error" role="alert" className="text-xs font-bold text-red-700 mt-1">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="signup-password" className="block text-xs font-bold text-siraj-text mb-1.5">
                  كلمة المرور
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    dir="ltr"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby="signup-password-hint"
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 pl-11 pr-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-siraj-muted hover:text-siraj-emerald"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p
                  id="signup-password-hint"
                  className={`text-xs mt-1.5 flex items-center gap-1.5 ${
                    passwordHasMinLength ? 'text-emerald-700 font-bold' : 'text-siraj-muted'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.</span>
                </p>
                {fieldErrors.password && (
                  <p role="alert" className="text-xs font-bold text-red-700 mt-1">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="signup-confirm-password" className="block text-xs font-bold text-siraj-text mb-1.5">
                  تأكيد كلمة المرور
                </label>
                <div className="relative">
                  <input
                    id="signup-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    dir="ltr"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (fieldErrors.confirmPassword) {
                        setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={
                      fieldErrors.confirmPassword ? 'signup-confirm-error' : undefined
                    }
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 pl-11 pr-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-siraj-muted hover:text-siraj-emerald"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {passwordsMatch && !fieldErrors.confirmPassword && (
                  <p className="text-xs font-bold text-emerald-700 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>كلمتا المرور متطابقتان.</span>
                  </p>
                )}
                {fieldErrors.confirmPassword && (
                  <p id="signup-confirm-error" role="alert" className="text-xs font-bold text-red-700 mt-1">
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                data-testid="signup-submit-btn"
                className="btn-primary w-full rounded-full py-3.5 text-sm font-extrabold mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري إنشاء الحساب وإرسال رابط التأكيد...</span>
                  </>
                ) : (
                  <span>إنشاء حساب مجاني</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
