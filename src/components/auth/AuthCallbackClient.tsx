import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  ArrowLeft,
  Mail,
} from 'lucide-react';
import {
  completeAuthCallbackFromUrl,
  resendVerificationEmail,
  sanitizeNextPath,
  type AuthUserProfile,
} from '@/lib/supabase';

interface AuthCallbackClientProps {
  /** Optional override for tests */
  callbackUrl?: string;
  /** Optional redirect handler for tests */
  onRedirect?: (path: string) => void;
  /** Delay before automatic redirect in ms (default 1200) */
  redirectDelayMs?: number;
}

const RESEND_COOLDOWN_SECONDS = 60;

export default function AuthCallbackClient({
  callbackUrl,
  onRedirect,
  redirectDelayMs = 1200,
}: AuthCallbackClientProps) {
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [profile, setProfile] = useState<AuthUserProfile | null>(null);
  const [redirectTo, setRedirectTo] = useState<string>('/dashboard');
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Resend form inside expired/invalid link state
  const [resendEmail, setResendEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    let redirectTimer: number | undefined;

    completeAuthCallbackFromUrl(callbackUrl).then((result) => {
      if (!active) return;

      const safeDest = sanitizeNextPath(result.redirectTo, '/dashboard');
      setRedirectTo(safeDest);

      if (result.ok && result.profile) {
        setProfile(result.profile);
        setStatus('success');

        // Clean sensitive query/hash parameters from the URL bar without reloading
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          try {
            window.history.replaceState({}, document.title, '/auth/callback');
          } catch {
            // ignore
          }
        }

        redirectTimer = window.setTimeout(() => {
          if (onRedirect) {
            onRedirect(safeDest);
          } else if (typeof window !== 'undefined') {
            window.location.assign(safeDest);
          }
        }, redirectDelayMs);
      } else {
        setStatus('error');
        setErrorMessage(
          result.errorMessageAr ||
            'انتهت صلاحية رابط التأكيد أو سبق استخدامه. أرسل رسالة تأكيد جديدة للمتابعة.'
        );
      }
    });

    return () => {
      active = false;
      if (redirectTimer) window.clearTimeout(redirectTimer);
    };
  }, [callbackUrl, onRedirect, redirectDelayMs]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleResendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resendLoading || resendCooldown > 0) return;
    setResendFeedback(null);

    if (!resendEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resendEmail.trim())) {
      setResendFeedback({
        type: 'error',
        text: 'يرجى إدخال بريد إلكتروني صحيح لإعادة إرسال رسالة التأكيد.',
      });
      return;
    }

    setResendLoading(true);
    try {
      await resendVerificationEmail(resendEmail.trim(), redirectTo);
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
            : 'تعذّر إرسال رسالة التأكيد حالياً. حاول مجدداً بعد قليل.',
      });
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto" data-testid="auth-callback-client">
      {status === 'verifying' && (
        <div
          className="card-surface p-8 sm:p-12 bg-white text-center space-y-5"
          data-testid="callback-verifying"
        >
          <div className="w-16 h-16 rounded-2xl bg-siraj-sage text-siraj-emerald flex items-center justify-center mx-auto">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
          <h2 className="text-2xl font-extrabold text-siraj-emerald">
            جارٍ تأكيد بريدك الإلكتروني…
          </h2>
          <p className="text-sm sm:text-base text-siraj-muted leading-relaxed">
            لحظات قليلة بينما نتحقّق من رابط التأكيد ونجهّز حسابك في مدرسة عمر بن الخطاب ببسكرة.
          </p>
        </div>
      )}

      {status === 'success' && (
        <div
          className="card-surface p-8 sm:p-12 bg-white border-2 border-siraj-gold/50 text-center space-y-5"
          data-testid="callback-success"
          role="status"
        >
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <span className="badge-gold">تم التفعيل بنجاح</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-siraj-emerald">
              تم تأكيد بريدك الإلكتروني وتسجيل دخولك بنجاح. جارٍ تحويلك إلى حسابك…
            </h2>
            {profile && (
              <p className="text-sm text-siraj-muted">
                مرحباً بك يا <strong className="text-siraj-emerald">{profile.fullName}</strong> في
                مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله — بسكرة.
              </p>
            )}
          </div>

          <div className="pt-2">
            <a
              href={redirectTo}
              className="btn-primary rounded-full px-8 py-3.5 text-sm font-extrabold"
            >
              <span>الانتقال إلى لوحة التقدّم الآن</span>
              <ArrowLeft className="w-4 h-4" />
            </a>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div
          className="card-surface p-7 sm:p-10 bg-white border-2 border-red-200 space-y-6"
          data-testid="callback-error"
          role="alert"
        >
          <div className="text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-siraj-emerald">
              تعذّر تأكيد رابط التفعيل
            </h2>
            <p className="text-sm sm:text-base text-red-900 font-medium leading-relaxed">
              {errorMessage}
            </p>
          </div>

          <form
            onSubmit={handleResendSubmit}
            noValidate
            className="p-5 rounded-2xl bg-siraj-cream/60 border border-siraj-sage space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-siraj-emerald">
              <Mail className="w-4 h-4 text-siraj-gold-dark" />
              <span>إعادة إرسال رسالة تأكيد جديدة</span>
            </div>

            <div>
              <label htmlFor="callback-resend-email" className="block text-xs font-bold text-siraj-text mb-1.5">
                البريد الإلكتروني الذي سجّلت به
              </label>
              <input
                id="callback-resend-email"
                type="email"
                dir="ltr"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-xl border border-siraj-sage bg-white px-4 py-3 text-sm focus:border-siraj-emerald focus:outline-none"
              />
            </div>

            {resendFeedback && (
              <div
                role="status"
                data-testid="callback-resend-feedback"
                className={`p-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-2 ${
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

            <button
              type="submit"
              disabled={resendLoading || resendCooldown > 0}
              data-testid="callback-resend-btn"
              className="btn-primary w-full rounded-full py-3 text-sm font-extrabold disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {resendLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري إرسال رسالة التأكيد...</span>
                </>
              ) : resendCooldown > 0 ? (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>يمكنك إعادة الإرسال بعد {resendCooldown} ثانية</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>إرسال رسالة تأكيد جديدة</span>
                </>
              )}
            </button>
          </form>

          <div className="text-center pt-2 space-y-2">
            <a
              href="/login"
              className="btn-secondary w-full rounded-full py-3 text-sm font-extrabold"
            >
              إذا سبق تأكيد حسابك، اضغط هنا لتسجيل الدخول
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
