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
} from 'lucide-react';
import {
  getSupabaseCredentials,
  getCurrentUserProfile,
  signInWithSupabaseEmail,
  signUpWithSupabaseEmail,
  loginWithLocalDemoRole,
  signOutUser,
  getRoleLabelAr,
  type AuthUserProfile,
  type UserRole,
} from '@/lib/supabase';

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة. إذا لم يكن لديك حساب بعد، اضغط على «إنشاء حساب جديد».';
  }
  if (lower.includes('email not confirmed')) {
    return 'يرجى تأكيد بريدك الإلكتروني عبر الرابط المرسل إليك أولاً قبل تسجيل الدخول.';
  }
  if (lower.includes('user already registered')) {
    return 'هذا البريد الإلكتروني مسجّل بالفعل. يمكنك تسجيل الدخول مباشرة.';
  }
  if (lower.includes('password should be at least')) {
    return 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.';
  }
  return message;
}

export default function AuthClient() {
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [selectedDemoRole, setSelectedDemoRole] = useState<UserRole>('admin');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [isSbConfigured, setIsSbConfigured] = useState(false);

  const refreshState = async () => {
    const creds = getSupabaseCredentials();
    setIsSbConfigured(creds.isConfigured);
    const profile = await getCurrentUserProfile();
    setUser(profile);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam === 'signup') {
      setActiveTab('signup');
    }
    refreshState();
    window.addEventListener('omar:auth-updated', refreshState);
    return () => window.removeEventListener('omar:auth-updated', refreshState);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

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
      setMessage({
        type: 'error',
        text:
          err instanceof Error
            ? translateAuthError(err.message)
            : 'تعذّر تسجيل الدخول. تأكد من البريد وكلمة المرور.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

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
      const profile = await signUpWithSupabaseEmail(email, password, fullName);
      setUser(profile);
      setMessage({
        type: 'success',
        text: 'تم إنشاء حسابك بنجاح! مرحباً بك في مدرسة عمر بن الخطاب ببسكرة.',
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err instanceof Error
            ? translateAuthError(err.message)
            : 'تعذّر إنشاء الحساب.',
      });
    } finally {
      setLoading(false);
    }
  };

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

      {message && (
        <div
          className={`p-4 rounded-xl border flex items-center gap-3 text-sm font-bold ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-red-50 border-red-300 text-red-950'
          }`}
          role="alert"
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Quick 1-Click Role Switcher (Only when running locally without env keys) */}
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
        <div className="flex border-b border-siraj-sage bg-siraj-cream/60">
          <button
            type="button"
            onClick={() => {
              setActiveTab('login');
              setMessage(null);
            }}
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
            onClick={() => {
              setActiveTab('signup');
              setMessage(null);
            }}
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
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1.5">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1.5">
                  كلمة المرور
                </label>
                <input
                  type="password"
                  required
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
              </div>

              {!isSbConfigured && (
                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1.5">
                    نوع الحساب
                  </label>
                  <select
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
                className="btn-primary w-full rounded-full py-3.5 text-sm font-extrabold mt-2"
              >
                {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
              </button>
            </form>
          )}

          {/* TAB 2: SIGNUP */}
          {activeTab === 'signup' && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1.5">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: أحمد التونسي"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1.5">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1.5">
                  كلمة المرور (6 أحرف على الأقل)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-4 py-3 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
              </div>

              {!isSbConfigured && (
                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1.5">
                    نوع الحساب
                  </label>
                  <select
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
                className="btn-primary w-full rounded-full py-3.5 text-sm font-extrabold mt-2"
              >
                {loading ? 'جاري إنشاء الحساب...' : 'إنشاء حساب مجاني'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
