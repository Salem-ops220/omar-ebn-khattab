import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  UserCheck,
  GraduationCap,
  LogIn,
  UserPlus,
  LogOut,
  Database,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import {
  getSupabaseCredentials,
  saveSupabaseCredentialsToBrowser,
  clearSupabaseCredentialsFromBrowser,
  getCurrentUserProfile,
  signInWithSupabaseEmail,
  signUpWithSupabaseEmail,
  loginWithLocalDemoRole,
  signOutUser,
  getRoleLabelAr,
  type AuthUserProfile,
  type UserRole,
} from '@/lib/supabase';

export default function AuthClient() {
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'login' | 'signup' | 'supabase-config'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [selectedDemoRole, setSelectedDemoRole] = useState<UserRole>('admin');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Supabase connection config fields
  const [sbUrl, setSbUrl] = useState('');
  const [sbAnonKey, setSbAnonKey] = useState('');
  const [isSbConfigured, setIsSbConfigured] = useState(false);

  const refreshState = async () => {
    const creds = getSupabaseCredentials();
    setIsSbConfigured(creds.isConfigured);
    setSbUrl(creds.url);
    setSbAnonKey(creds.anonKey);
    const profile = await getCurrentUserProfile();
    setUser(profile);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam === 'signup') {
      setActiveTab('signup');
    } else if (tabParam === 'supabase') {
      setActiveTab('supabase-config');
    }
    refreshState();
    window.addEventListener('omar:auth-updated', refreshState);
    return () => window.removeEventListener('omar:auth-updated', refreshState);
  }, []);

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const { isConfigured } = getSupabaseCredentials();
    if (!isConfigured) {
      // Local Demo Mode Login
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
        text: `تم تسجيل الدخول عبر قاعدة بيانات Supabase بنجاح بصلاحية: ${getRoleLabelAr(profile.role)}`,
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'تعذّر تسجيل الدخول. تأكد من البريد وكلمة المرور.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSupabaseSignUp = async (e: React.FormEvent) => {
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
        text: `تم إنشاء الحساب المحلي وتفعيله بصلاحية: ${getRoleLabelAr(profile.role)}`,
      });
      return;
    }

    setLoading(true);
    try {
      const profile = await signUpWithSupabaseEmail(email, password, fullName);
      setUser(profile);
      setMessage({
        type: 'success',
        text: 'تم إنشاء الحساب بنجاح! (أول حساب يُسجّل في قاعدة البيانات يحصل تلقائياً على صلاحية مدير المدرسة Admin).',
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر إنشاء الحساب.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSupabaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbUrl.trim() || !sbAnonKey.trim()) {
      setMessage({
        type: 'error',
        text: 'يرجى إدخال رابط مشروع Supabase (Project URL) والمفتاح العام (Anon Key).',
      });
      return;
    }
    saveSupabaseCredentialsToBrowser(sbUrl, sbAnonKey);
    refreshState();
    setMessage({
      type: 'success',
      text: 'تم حفظ إعدادات الاتصال بـ Supabase وتفعيل وضع السحابة!',
    });
    setActiveTab('login');
  };

  const handleDisconnectSupabase = () => {
    clearSupabaseCredentialsFromBrowser();
    refreshState();
    setMessage({
      type: 'success',
      text: 'تم فصل إعدادات Supabase والعودة إلى الوضع المحلي التجريبي.',
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8" data-testid="auth-client">
      {/* Connection Mode Banner */}
      <div className="card-surface p-5 bg-white border-r-4 border-r-siraj-gold flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Database className="w-6 h-6 text-siraj-emerald shrink-0 mt-0.5" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-extrabold text-siraj-emerald">
                حالة نظام الحسابات وقاعدة البيانات:
              </span>
              {isSbConfigured ? (
                <span className="badge-emerald">متصل بسحابة Supabase المجانية ✓</span>
              ) : (
                <span className="badge-gold">الوضع المحلي التجريبي مفعّل (جاهز للربط مع Supabase)</span>
              )}
            </div>
            <p className="text-xs text-siraj-muted mt-1">
              {isSbConfigured
                ? `متصل بالمشروع: ${sbUrl}`
                : 'يمكنك تسجيل الدخول فوراً وتجربة الصلاحيات الثلاث (مدير المدرسة / معلّم / طالب)، أو ربط مشروعك المجاني على Supabase بضغطة واحدة.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('supabase-config')}
          className="btn-secondary text-xs py-2 px-4 shrink-0"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{isSbConfigured ? 'تعديل ربط Supabase' : 'ربط حساب Supabase المجاني'}</span>
        </button>
      </div>

      {/* Currently Logged-in User Card */}
      {user && (
        <div className="card-surface p-6 sm:p-8 bg-gradient-to-l from-siraj-emerald to-siraj-emerald-light text-white space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-siraj-gold text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                أنت مسجّل الدخول حالياً
              </span>
              <h2 className="text-2xl font-extrabold text-white">{user.fullName}</h2>
              <p className="text-xs sm:text-sm text-siraj-sage">{user.email}</p>
              <p className="text-xs font-bold text-siraj-gold pt-1">
                الصلاحية (Role): {getRoleLabelAr(user.role)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {(user.role === 'admin' || user.role === 'teacher') && (
                <a href="/admin" className="btn-gold text-xs sm:text-sm py-3 px-5">
                  <span>الدخول إلى لوحة الإدارة</span>
                  <ArrowLeft className="w-4 h-4" />
                </a>
              )}
              <a
                href="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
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
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-red-500/20 hover:bg-red-500/35 border border-red-300/30 text-white text-xs font-bold transition-colors"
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

      {/* Quick 1-Click Role Switcher (When in Local Demo Mode or Testing Roles) */}
      {!isSbConfigured && (
        <section className="card-surface p-6 bg-white space-y-4">
          <div>
            <span className="badge-emerald mb-1">تجربة الصلاحيات الثلاث فوراً</span>
            <h3 className="text-lg font-extrabold text-siraj-emerald">
              الدخول السريع حسب الصلاحية (Role-Based Access)
            </h3>
            <p className="text-xs text-siraj-muted mt-0.5">
              اضغط على أيّ صلاحية أدناه لتفعيلها فوراً وتجربة الفرق بين صلاحيات المدير والمعلّم والطالب في الموقع:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                const p = loginWithLocalDemoRole('admin');
                setUser(p);
                setMessage({
                  type: 'success',
                  text: 'تم الدخول بصلاحية: مدير المدرسة (Admin) — يمكنك إضافة واعتماد وحذف الدروس وإدارة المعلمين.',
                });
              }}
              className={`p-4 rounded-2xl border-2 text-right transition-all space-y-2 ${
                user?.role === 'admin'
                  ? 'border-siraj-gold bg-siraj-gold-light/40'
                  : 'border-siraj-sage hover:border-siraj-emerald bg-siraj-cream/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <ShieldCheck className="w-6 h-6 text-siraj-emerald" />
                <span className="badge-gold">Admin</span>
              </div>
              <h4 className="font-extrabold text-base text-siraj-emerald">1. مدير المدرسة</h4>
              <p className="text-xs text-siraj-muted leading-relaxed">
                صلاحية كاملة لإضافة وتعديل الدروس، اعتماد نشرها رسمياً، حذف الدروس، وترقية حسابات المعلمين.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                const p = loginWithLocalDemoRole('teacher');
                setUser(p);
                setMessage({
                  type: 'success',
                  text: 'تم الدخول بصلاحية: معلّم بالمدرسة (Teacher) — يمكنك إضافة الدروس والاختبارات ورفع الفيديو للمراجعة.',
                });
              }}
              className={`p-4 rounded-2xl border-2 text-right transition-all space-y-2 ${
                user?.role === 'teacher'
                  ? 'border-siraj-gold bg-siraj-gold-light/40'
                  : 'border-siraj-sage hover:border-siraj-emerald bg-siraj-cream/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <UserCheck className="w-6 h-6 text-siraj-emerald" />
                <span className="badge-emerald">Teacher</span>
              </div>
              <h4 className="font-extrabold text-base text-siraj-emerald">2. معلّم / شيخ حلقة</h4>
              <p className="text-xs text-siraj-muted leading-relaxed">
                يدخل إلى لوحة الإدارة لإعداد الدروس الجديدة ورفع الفيديوهات والاختبارات (بانتظار اعتماد المدير).
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                const p = loginWithLocalDemoRole('student');
                setUser(p);
                setMessage({
                  type: 'success',
                  text: 'تم الدخول بصلاحية: طالب (Student) — يمكنك دراسة الدروس وحفظ تقدّمك (لوحة الإدارة مغلقة للطلبة).',
                });
              }}
              className={`p-4 rounded-2xl border-2 text-right transition-all space-y-2 ${
                user?.role === 'student'
                  ? 'border-siraj-gold bg-siraj-gold-light/40'
                  : 'border-siraj-sage hover:border-siraj-emerald bg-siraj-cream/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <GraduationCap className="w-6 h-6 text-siraj-emerald" />
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white border border-siraj-sage text-siraj-text">
                  Student
                </span>
              </div>
              <h4 className="font-extrabold text-base text-siraj-emerald">3. طالب علم</h4>
              <p className="text-xs text-siraj-muted leading-relaxed">
                يتصفّح المسارات ويدرس الدروس ويجتاز الاختبارات مع مزامنة تقدّمه الدراسي، دون صلاحية دخول لوحة الإدارة.
              </p>
            </button>
          </div>
        </section>
      )}

      {/* Auth & Supabase Configuration Tabs */}
      <div className="card-surface bg-white overflow-hidden">
        <div className="flex border-b border-siraj-sage bg-siraj-cream/60">
          <button
            type="button"
            onClick={() => setActiveTab('login')}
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
            onClick={() => setActiveTab('signup')}
            className={`flex-1 py-4 px-4 text-sm font-extrabold flex items-center justify-center gap-2 border-b-2 transition-all ${
              activeTab === 'signup'
                ? 'border-siraj-emerald text-siraj-emerald bg-white'
                : 'border-transparent text-siraj-muted hover:text-siraj-text'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>إنشاء حساب جديد</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('supabase-config')}
            className={`flex-1 py-4 px-4 text-sm font-extrabold flex items-center justify-center gap-2 border-b-2 transition-all ${
              activeTab === 'supabase-config'
                ? 'border-siraj-emerald text-siraj-emerald bg-white'
                : 'border-transparent text-siraj-muted hover:text-siraj-text'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>إعدادات ربط Supabase</span>
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {/* TAB 1: LOGIN */}
          {activeTab === 'login' && (
            <form onSubmit={handleSupabaseLogin} className="max-w-md mx-auto space-y-4">
              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@omar-school.tn"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1">
                  كلمة المرور
                </label>
                <input
                  type="password"
                  required
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm"
                />
              </div>

              {!isSbConfigured && (
                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    الصلاحية (في الوضع المحلي التجريبي)
                  </label>
                  <select
                    value={selectedDemoRole}
                    onChange={(e) => setSelectedDemoRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-bold text-siraj-emerald"
                  >
                    <option value="admin">مدير المدرسة (Admin)</option>
                    <option value="teacher">معلّم / أستاذ بالمدرسة (Teacher)</option>
                    <option value="student">طالب (Student)</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3.5 text-sm"
              >
                {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
              </button>
            </form>
          )}

          {/* TAB 2: SIGNUP */}
          {activeTab === 'signup' && (
            <form onSubmit={handleSupabaseSignUp} className="max-w-md mx-auto space-y-4">
              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: الشيخ محمد التونسي"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@omar-school.tn"
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1">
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
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm"
                />
              </div>

              {!isSbConfigured && (
                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    اختر نوع الحساب (الوضع المحلي)
                  </label>
                  <select
                    value={selectedDemoRole}
                    onChange={(e) => setSelectedDemoRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-bold text-siraj-emerald"
                  >
                    <option value="admin">مدير المدرسة (Admin)</option>
                    <option value="teacher">معلّم / أستاذ بالمدرسة (Teacher)</option>
                    <option value="student">طالب (Student)</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3.5 text-sm"
              >
                {loading ? 'جاري إنشاء الحساب...' : 'إنشاء حساب مجاني'}
              </button>
            </form>
          )}

          {/* TAB 3: SUPABASE CONNECTION SETUP */}
          {activeTab === 'supabase-config' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-siraj-cream border border-siraj-sage space-y-2 text-xs sm:text-sm text-siraj-text leading-relaxed">
                <h4 className="font-extrabold text-siraj-emerald text-base">
                  كيف تربط الموقع بحساب Supabase مجاني في دقيقتين؟
                </h4>
                <ol className="list-decimal list-inside space-y-1.5">
                  <li>
                    افتح موقع{' '}
                    <a
                      href="https://supabase.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-siraj-emerald font-bold underline"
                    >
                      supabase.com
                    </a>{' '}
                    وأنشئ مشروعاً مجانياً جديداً (Free Project).
                  </li>
                  <li>
                    من القائمة الجانبية في Supabase، افتح <strong>SQL Editor</strong>، ثم انسخ محتوى ملف{' '}
                    <code className="bg-white px-1.5 py-0.5 rounded border">supabase/schema.sql</code>{' '}
                    الموجود في مشروعك واضغط <strong>Run</strong> (سيقوم بإنشاء جدول المستخدمين والصلاحيات وجدول الدروس وتفعيل الحماية تلقائياً).
                  </li>
                  <li>
                    من <strong>Project Settings → API</strong>، انسخ <strong>Project URL</strong> و{' '}
                    <strong>anon public key</strong> والصقهما في الحقول أدناه (أو في ملف <code>.env</code>).
                  </li>
                </ol>
              </div>

              <form onSubmit={handleSaveSupabaseConfig} className="space-y-4 max-w-xl">
                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    رابط مشروع Supabase (Project URL)
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    required
                    value={sbUrl}
                    onChange={(e) => setSbUrl(e.target.value)}
                    placeholder="https://xyzcompany.supabase.co"
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    المفتاح العام (Anon Public Key)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={sbAnonKey}
                    onChange={(e) => setSbAnonKey(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button type="submit" className="btn-primary text-sm py-3 px-6">
                    حفظ وتفعيل الاتصال بـ Supabase
                  </button>

                  {isSbConfigured && (
                    <button
                      type="button"
                      onClick={handleDisconnectSupabase}
                      className="btn-secondary text-xs py-3 px-4"
                    >
                      فصل الاتصال والعودة للوضع المحلي
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
