import { useState } from 'react';
import {
  MessageSquare,
  CheckCircle2,
  Clock,
  Trash2,
  Mail,
  BookOpen,
  AlertTriangle,
  Sparkles,
  HelpCircle,
} from 'lucide-react';
import {
  updateReclamationStatus,
  deleteReclamation,
  type ReclamationCategory,
  type ReclamationItem,
  type ReclamationStatus,
} from '@/lib/supabase';

interface AdminMessagesPanelProps {
  messages: ReclamationItem[];
  isTeacherOnly: boolean;
  onUpdated: (next: ReclamationItem[]) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const CATEGORY_META: Record<
  ReclamationCategory,
  { label: string; badgeClass: string; icon: 'error' | 'tech' | 'idea' | 'question' }
> = {
  lesson_error: {
    label: 'ملاحظة علمية / تصحيح في درس',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    icon: 'error',
  },
  technical: {
    label: 'مشكلة تقنية',
    badgeClass: 'bg-red-50 text-red-800 border-red-200',
    icon: 'tech',
  },
  suggestion: {
    label: 'اقتراح تحسين',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: 'idea',
  },
  question: {
    label: 'استفسار عام',
    badgeClass: 'bg-siraj-sage text-siraj-emerald border-siraj-sage',
    icon: 'question',
  },
};

export default function AdminMessagesPanel({
  messages,
  isTeacherOnly,
  onUpdated,
  onNotify,
}: AdminMessagesPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ReclamationStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = messages.filter((m) =>
    statusFilter === 'all' ? true : m.status === statusFilter
  );

  const newCount = messages.filter((m) => m.status === 'new').length;
  const reviewCount = messages.filter((m) => m.status === 'in_review').length;
  const resolvedCount = messages.filter((m) => m.status === 'resolved').length;

  const handleStatusChange = async (id: string, nextStatus: ReclamationStatus) => {
    setBusyId(id);
    const ok = await updateReclamationStatus(id, nextStatus);
    setBusyId(null);
    if (ok) {
      onUpdated(messages.map((m) => (m.id === id ? { ...m, status: nextStatus } : m)));
      onNotify('success', 'تم تحديث حالة الرسالة بنجاح.');
    } else {
      onNotify('error', 'تعذّر تحديث حالة الرسالة.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذه الرسالة نهائياً؟')) return;
    setBusyId(id);
    const ok = await deleteReclamation(id);
    setBusyId(null);
    if (ok) {
      onUpdated(messages.filter((m) => m.id !== id));
      onNotify('success', 'تم حذف الرسالة.');
    } else {
      onNotify('error', 'تعذّر حذف الرسالة.');
    }
  };

  return (
    <section className="space-y-6" data-testid="admin-messages-panel">
      {/* Header & Filter Pills */}
      <div className="bg-white rounded-2xl border border-siraj-sage p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="badge-gold mb-1">صندوق التواصل والاستدراكات</span>
          <h2 className="text-2xl font-extrabold text-siraj-emerald">
            الرسائل والملاحظات على الدروس
          </h2>
          <p className="text-xs sm:text-sm text-siraj-muted mt-1">
            تصل هنا جميع الملاحظات العلمية، والتصحيحات المقترحة على الدروس، والمشاكل التقنية التي يرسلها الطلبة والزوار.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `الكل (${messages.length})` },
            { id: 'new', label: `جديد (${newCount})` },
            { id: 'in_review', label: `قيد المراجعة (${reviewCount})` },
            { id: 'resolved', label: `تمت المعالجة (${resolvedCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as 'all' | ReclamationStatus)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                statusFilter === tab.id
                  ? 'bg-siraj-emerald text-white shadow-sm'
                  : 'bg-siraj-cream text-siraj-text hover:bg-siraj-sage'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Messages List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-siraj-sage p-12 text-center space-y-3 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-siraj-sage/60 text-siraj-emerald flex items-center justify-center mx-auto">
            <MessageSquare className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-extrabold text-siraj-emerald">
            صندوق الرسائل والملاحظات فارغ حالياً
          </h3>
          <p className="text-xs sm:text-sm text-siraj-muted max-w-md mx-auto">
            عندما يرسل أي طالب ملاحظة أو بلاغاً عن خطأ في أحد الدروس عبر صفحة السياسة العلمية أو من داخل الدرس، ستظهر هنا فوراً للمتابعة والمعالجة.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const meta = CATEGORY_META[item.category] || CATEGORY_META.question;
            return (
              <article
                key={item.id}
                className={`bg-white rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4 transition-all ${
                  item.status === 'new'
                    ? 'border-r-4 border-r-siraj-gold border-siraj-sage'
                    : 'border-siraj-sage'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${meta.badgeClass}`}
                      >
                        {meta.icon === 'error' && <AlertTriangle className="w-3.5 h-3.5" />}
                        {meta.icon === 'idea' && <Sparkles className="w-3.5 h-3.5" />}
                        {meta.icon === 'question' && <HelpCircle className="w-3.5 h-3.5" />}
                        {meta.label}
                      </span>

                      {item.status === 'new' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-siraj-gold text-siraj-emerald-dark">
                          جديد
                        </span>
                      )}
                      {item.status === 'in_review' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
                          قيد المراجعة
                        </span>
                      )}
                      {item.status === 'resolved' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900">
                          <CheckCircle2 className="w-3 h-3" />
                          تمت المعالجة
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-siraj-muted pt-1">
                      <strong className="text-sm text-siraj-emerald">{item.sender_name}</strong>
                      {item.sender_email && (
                        <a
                          href={`mailto:${item.sender_email}`}
                          dir="ltr"
                          className="inline-flex items-center gap-1 hover:text-siraj-emerald font-mono"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          {item.sender_email}
                        </a>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(item.created_at).toLocaleDateString('ar-TN', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Status Controls */}
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label="حالة الرسالة"
                      disabled={busyId === item.id}
                      value={item.status}
                      onChange={(e) =>
                        handleStatusChange(item.id, e.target.value as ReclamationStatus)
                      }
                      className="px-3 py-1.5 rounded-xl border border-siraj-sage bg-siraj-cream/50 text-xs font-bold text-siraj-emerald focus:outline-none focus:border-siraj-gold"
                    >
                      <option value="new">جديد</option>
                      <option value="in_review">قيد المراجعة</option>
                      <option value="resolved">تمت المعالجة ✓</option>
                    </select>

                    {!isTeacherOnly && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDelete(item.id)}
                        className="p-2 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 transition-colors"
                        title="حذف الرسالة"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {item.lesson_title && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-siraj-cream border border-siraj-sage text-xs font-bold text-siraj-emerald">
                    <BookOpen className="w-3.5 h-3.5 text-siraj-gold-dark" />
                    <span>الدرس المعني: {item.lesson_title}</span>
                  </div>
                )}

                <p className="text-sm sm:text-base text-siraj-text leading-relaxed bg-siraj-cream/40 p-4 rounded-xl border border-siraj-sage/70 whitespace-pre-line">
                  {item.message}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
